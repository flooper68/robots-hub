import * as THREE from "three";
import type { Project } from "../projects/types";
import type { Dynamics } from "./dynamics";

/** How far a push goes, how far away the hand starts and ends, and how high it lifts the robot, in holes. */
const ALONG = 6, AWAY = 16, LIFT = 3;
/** Seconds the hand takes to come, to carry the robot back, to let it come to rest there, and to go away. */
const COME = 0.4, CARRY = 1.4, REST = 0.4, LEAVE = 0.6;
/** Seconds in which it appears, far from the robot, and disappears again there. */
const FADE = 0.2;
/** Slower than this, in holes a second, the robot stands still. Nearer to the start than this, in holes, it is there. */
const STILL = 0.3, NEAR = 0.3;

const smooth = (x: number, from = 0, to = 1) => THREE.MathUtils.smoothstep(x, from, to);

/**
 * Somebody who pushes the robot along the floor and lets go. A hand comes from behind, carries the robot back to where it
 * started if it isn't there, and pushes it faster and faster until it goes as fast as it should. From then on only
 * friction decides how far it rolls. Visitors do it by themselves; whoever uses the page can choose a push.
 */
export class Pusher {
  /** The pushes since the start, by their place in the list, one after the other. */
  was: number[] = [];
  /** How far each of them took the robot, in cm from where it stood. The last one still counts. */
  rolled: number[] = [];
  /** The push that is on its way: from the moment somebody wants it until the hand lets go. */
  next: number | null = null;
  /** A push that was chosen while the hand was pushing: its turn comes after that one. */
  private after: number | null = null;
  private own = false;
  private visits = 0;
  private rest = 0;
  private act: { does: "come" | "carry" | "rest" | "push" | "leave"; t: number; from: THREE.Matrix4 } | null = null;
  private home: THREE.Matrix4 | null = null;
  constructor(private readonly def: NonNullable<Project["push"]>) {}

  reset() { this.was = []; this.rolled = []; this.next = this.after = null; this.own = false; this.visits = 0; this.rest = 0; this.act = null; this.home = null; }

  /** Push like this as soon as the robot stands still, also in place of a push whose hand is still on its way. Visitors stay away until the next start. */
  push(k: number) { this.own = true; if (this.act?.does === "push") this.after = k; else this.next = k; }

  /** Where the hand is, from where it was built. Null while nobody is there. `robot` is where the robot is now. */
  hand(robot: THREE.Matrix4): THREE.Matrix4 | null {
    if (!this.act) return null;
    const { does, t, from } = this.act, back = does === "come" ? 1 - smooth(t / COME) : does === "leave" ? smooth(t / LEAVE) : 0;
    return (does === "leave" ? from : robot).clone().multiply(new THREE.Matrix4().makeTranslation(-AWAY * back, 0, 0));
  }

  /** How much of the hand can be seen, 0 to 1: it doesn't come out of nothing at once. */
  seen(): number {
    const a = this.act;
    return !a ? 0 : a.does === "come" ? Math.min(1, a.t / FADE) : a.does === "leave" ? Math.min(1, Math.max(0, LEAVE - a.t) / FADE) : 1;
  }

  /** Advance by dt seconds. `reading`: a program is at work and reads the motor. `free`: nothing drives the motor. */
  step(dt: number, reading: boolean, free: boolean, dyn: Dynamics, body: number) {
    const robot = dyn.matrix.get(body)!;
    this.home ??= robot.clone();
    const go = (does: NonNullable<Pusher["act"]>["does"]) => { this.act = { does, t: 0, from: robot.clone() }; };
    const a = this.act;
    if (this.was.length && (!a || a.does === "leave" || a.does === "come")) this.rolled[this.was.length - 1] = 0.8 * Math.hypot(robot.elements[12] - this.home.elements[12], robot.elements[14] - this.home.elements[14]);
    if (!a || a.does === "leave") {
      const still = free && dyn.pace(body) < STILL;
      this.rest = still && reading ? this.rest + dt : 0;
      if (this.next === null && !this.own && !a && this.rest >= (this.visits ? this.def.wait : this.def.first) && this.visits < this.def.visitors.length) this.next = this.def.visitors[this.visits++];
      if (a && (a.t += dt) >= LEAVE) this.act = null;
      if (this.next !== null && still && !this.act) go("come");
      return;
    }
    a.t += dt;
    if (a.does === "come" && a.t >= COME) go(new THREE.Vector3().setFromMatrixPosition(robot).distanceTo(new THREE.Vector3().setFromMatrixPosition(this.home)) > NEAR ? "carry" : "push");
    else if (a.does === "carry") {
      const s = a.t / CARRY, p = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(), p2 = new THREE.Vector3(), q2 = new THREE.Quaternion();
      a.from.decompose(p, q, one); this.home.decompose(p2, q2, one);
      // up first, then back, then down
      const over = smooth(s, 0.15, 0.85);
      dyn.carry(body, new THREE.Matrix4().compose(p.lerp(p2, over).add(new THREE.Vector3(0, LIFT * smooth(s, 0, 0.25) * (1 - smooth(s, 0.75, 1)), 0)), q.slerp(q2, over), one));
      if (s >= 1) go("rest");
    } else if (a.does === "rest" && a.t >= REST) go("push");
    else if (a.does === "push") {
      const top = this.def.by[this.next!].speed / 0.8, long = (2 * ALONG) / top; // evenly faster, from nothing to top
      if (a.t < long) { dyn.pushing = { body, v: new THREE.Vector3(1, 0, 0).transformDirection(robot).setY(0).setLength((top * a.t) / long) }; return; }
      dyn.pushing = null;
      this.was.push(this.next!); this.next = this.after; this.after = null; go("leave");
    }
  }
}
