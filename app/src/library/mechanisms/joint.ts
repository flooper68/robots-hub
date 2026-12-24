import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, Q, view, Y0, type Model } from "../build";
import { bodyOf, FRAME, handA, MOTOR, motor, pointAt, r0, run, type Mechanism } from "../mech/kit";

/** The motor's axle is at hole X. Both magenta beams start ARM holes from it, one on each side. */
const X = 3, ARM = 3;
/** Which way a beam points, seen from its first hole. */
const along = (w: World, m: Model, tag: string) => pointAt(w, m, tag, [4, 0, 0]).sub(pointAt(w, m, tag, [0, 0, 0])).normalize();
/** Angle between a magenta beam and the half of the arm it is pinned to, in degrees: 0 is straight on. */
const bend = (w: World, m: Model, tag: "hinged" | "locked") => (along(w, m, tag).angleTo(along(w, m, "arm").multiplyScalar(tag === "hinged" ? -1 : 1)) * 180) / Math.PI;
/** How far the hinged beam is from hanging straight down, in degrees. */
const swing = (w: World, m: Model) => (Math.acos(Math.min(1, -along(w, m, "hinged").y)) * 180) / Math.PI;
const stiff = (w: World, m: Model) => (bend(w, m, "locked") > 1 ? `the beam on two pins has turned ${r0(bend(w, m, "locked"))}° on the arm` : undefined);
const goal = (w: World, m: Model) => stiff(w, m) ?? (Math.abs(motor(w) - 360) > 5 ? `the arm stopped at ${r0(motor(w))}°, not after a whole turn` : undefined) ?? (swing(w, m) > 6 ? `the beam on one pin is still ${r0(swing(w, m))}° from hanging straight down` : undefined);

/** Hanging straight down doesn't mean still: it comes past there twice in every swing. */
const still = (w: World, m: Model) => swing(w, m) < 3 && (w.dyn?.spin(bodyOf(w, m, "hinged")!) ?? 0) < 15;
const shaken = (w: World, m: Model) => stiff(w, m) ?? (still(w, m) ? "the beam on one pin isn't swinging any more" : undefined);

const mechanism: Mechanism = {
  id: "joint", name: "One pin or two", cat: "Linkages", engine: "dynamic",
  oneLiner: "One pin is a hinge. A second pin makes it a lock.",
  how: [
    "Both magenta beams are pinned to the same black arm. One of them has one pin. It can turn on that pin, so its weight keeps it hanging down.",
    "The other has two pins. To turn on one of them it would have to move the other, and the arm holds that one still. So it points wherever the arm points.",
    "Three beams pinned at their ends make a triangle, and it can't fold, even with only one pin in each corner. Four beams pinned into a square can fold flat.",
  ],
  formula: "one pin = a hinge · two pins = a lock",
  tryThis: "On the real one, pull one of the pins out of the beam that has two, and push that beam with a finger. Now it turns too. It is stiffer than the other one, because black pins grip and the smooth pin doesn't.",
  note: "On screen the smooth pin has almost no friction, so the beam goes on swinging for longer than the real one. Real pins also have a hair of play: with two of them you can still feel a tiny wobble.",
  combines: ["fourbar", "scissor"],
  hand: handA(-360, 360),
  programs: [
    { title: "Quarter turns", desc: "Four quarter turns with a rest after each. The beam on one pin keeps hanging down, wherever the pin is. The one on two pins stays in line with the arm.", code: run(`for q in range(4):\n    await motor.run_for_degrees(port.A, 90, 90, acceleration=100, deceleration=100)\n    await runloop.sleep_ms(1500)`), check: goal },
    { title: "Once round", desc: "One slow turn. The bend is the angle between a magenta beam and the arm: 0° is in line, 180° is folded back over it. At the one pin it goes through every angle between them. At the two pins it stays at 0°.", code: run(`await motor.run_for_degrees(port.A, 360, 60)\nawait runloop.sleep_ms(1500)`), check: goal },
    { title: "Shake it", desc: "The arm jerks to and fro five times. That throws the beam on one pin about, and it goes on swinging after the motor has stopped. The beam on two pins only moves with the arm.", code: run(`for k in range(5):\n    await motor.run_for_degrees(port.A, 30, 400, acceleration=3000, deceleration=3000)\n    await motor.run_for_degrees(port.A, -30, 400, acceleration=3000, deceleration=3000)\nawait runloop.sleep_ms(2000)`), check: shaken },
  ],
  readouts: (w, m) => [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" },
    { k: "Bend at the one pin", v: `${r0(bend(w, m, "hinged"))}°`, c: "out" },
    { k: "Bend at the two pins", v: `${r0(bend(w, m, "locked"))}°`, c: "ink" },
  ],
  anatomy: [
    MOTOR,
    { tag: "arm", name: "Arm", job: "Turns with the motor and carries a magenta beam near each end." },
    { tag: "hinge", name: "One pin", job: "A hinge. It is a smooth pin, so the beam turns on it easily." },
    { tag: "hinged", name: "Hinged beam", job: "Free to turn on its one pin. Gravity decides where it points." },
    { tag: "lock", name: "Second pin", job: "The difference between the two sides. It stops the beam from turning on the first pin." },
    { tag: "locked", name: "Locked beam", job: "Held by two pins, it moves as one piece with the arm." },
    FRAME("The beam the motor is pinned to. The arm's axle turns in its middle hole."),
  ],
  free: ["hinged"],
  uses: {
    examples: [["Scissors", "One pivot joins the two blades, so they can turn on each other and do nothing else."], ["Workshop fixtures", "Two pins fit into two holes in a part, so it can't shift or turn while it is drilled. On one pin it could still turn."], ["Truss bridges", "The beams are joined into triangles, so the bridge keeps its shape when a train goes over it."]],
  },
  build: () => new Build().frame(X, 7, X + 1)
    .step("Arm", "Push the axle through the middle hole of the azure beam into the motor, and slide the Beam 2 onto it by its cross hole. Put a black pin in the Beam 2's round hole, then press the black beam onto the axle and the pin, with the axle in its middle hole. The axle and the pin together lock it, so the arm turns with the motor. Turn it until it is level.")
    .driveAxle(X, 2).add("beam2", [X, Y0, 1]).beam(9, [X - 4, Y0, 2], [0, 0, 0], C.black, "arm").pin([X + 1, Y0, 1.5])
    .step("One pin", "Push the smooth pin into the second hole from the left end of the arm. Hang a magenta beam on it by its end hole. Flick the beam: it swings. One pin is a hinge.")
    .beam(5, [X - ARM, Y0, 3], [0, 0, -Q], C.magenta, "hinged").add("pin", [X - ARM, Y0, 2.5], {}, "hinge")
    .step("Two pins", "Push two black pins into the last two holes at the right end. Press the other magenta beam onto both, so that it sticks out in line with the arm. Try to turn it on the arm: it won't. Two pins are a lock.")
    .beam(5, [X + ARM, Y0, 3], [0, 0, 0], C.magenta, "locked").add("pin", [X + ARM, Y0, 2.5], {}, "lock1").add("pin", [X + ARM + 1, Y0, 2.5], {}, "lock")
    .done("joint", "One pin or two", view(4, 6, 33)),
};
export default mechanism;
