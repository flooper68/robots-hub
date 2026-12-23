import { PLASTIC as C } from "../../parts/materials";
import type { V3 } from "../../projects/types";
import type { World } from "../../sim/World";
import { at, Build, Q, turn, Y0, type Model, type XY } from "../build";
import { FRAME, handA, mod360, MOTOR, motor, pointOf, r0, run, turnOf, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The motor's axle, and the cross's 7 holes along and 1 up: √(7² + 1²) = √50 holes apart. That is the crank, 5 holes, times √2, which is what four slots need. */
const AXLE: XY = [3, Y0], HUB: XY = [10, Y0 + 1], ARM = 5;
/** At rest the crank points left, away from the cross, and the corner between two arms of the cross faces the motor's axle. */
const CRANK0 = Math.PI, CROSS0 = Math.atan2(4, 3);
/** The brake swings on the end of the back L-beam, 3 holes right of and 1 below the cross's axle, and leans over the small wheel (1.5 holes) with its edge (0.46). */
const BRAKE = Math.PI - Math.atan2(1, 3) - Math.asin(1.96 / Math.hypot(3, 1));
/** A place on the crank (u from its axle towards the pin, v across it) or on the cross (u and v along its arms), in layer z. */
const spot = (o: XY, a: number) => (u: number, v: number, z: number): V3 => [...at(at(o, u, a), v, a + Q), z];
const onCrank = spot(AXLE, CRANK0), onCross = spot(HUB, CROSS0);

const cross = (w: World, m: Model) => turnOf(w, m, "cross");
const quarters = (n: number) => (w: World, m: Model) => { const t = cross(w, m); return Math.abs(t - 90 * n) > 5 ? `the cross should have turned ${90 * n}°, but it turned ${r0(t)}°` : undefined; };

const mechanism: Mechanism = {
  id: "geneva", name: "Geneva drive", cat: "Turn & time", engine: "dynamic",
  oneLiner: "A crank that never stops turns a cross a quarter at a time.",
  how: [
    "Once every turn, the pin on the crank runs into a slot of the cross. It takes the cross along for a quarter turn and leaves through the same end.",
    "The pin comes in and goes out along the slot, not across it. So the cross starts gently, is fastest in the middle and has nearly stopped when the pin leaves.",
    "Until the pin comes back, the round back of the crank turns in the corner between two arms. The cross can't turn far without bumping into it.",
  ],
  formula: "one turn of the crank = 360° ÷ 4 slots = 90° of the cross",
  tryThis: "Turn the crank slowly and watch where the pin is. The cross only moves while the pin is in a slot, about a quarter of the time. Now turn the crank the other way: the cross steps backwards.",
  note: "On a real Geneva drive the back is a smooth disc that fits a hollow in the cross. Here five rounded ends stand on that circle, so the cross has some play, and if something turns it out of place, the crank can jam. The brake keeps it in place. Faster than about 700° a second, the cross can still swing out of place. In the simulation the axles turn without friction, so the brake does all of that work.",
  combines: ["ratchet", "cam", "crank"],
  hand: handA(-720, 720, "Motor A (crank)"),
  programs: [
    { title: "One turn, one step", desc: "The crank goes all the way round once. The cross makes a quarter turn and waits.", code: run(`await motor.run_for_degrees(port.A, 360, 180)`), check: quarters(1) },
    { title: "Wait, step, wait", desc: "One turn of the crank in three parts. The first 125° don't move the cross, the next 95° do the whole step, and the last 140° don't move it either.", code: run(`for part in (125, 95, 140):\n    await motor.run_for_degrees(port.A, part, 90)\n    await runloop.sleep_ms(1000)`), check: quarters(1) },
    { title: "Once round", desc: "Four turns of the crank without a stop. The cross stops four times and ends where it began.", code: run(`await motor.run_for_degrees(port.A, 4 * 360, 270)`), check: quarters(4) },
  ],
  readouts: (w, m) => {
    // the crank pin is 8 holes from the first hole of its beam; it is in a slot while it is nearer to the cross's axle than the arms are long
    const [x, y] = pointOf(w, m, "crank", [8, 0, 0]), inside = Math.hypot(x - HUB[0], y - HUB[1]) < ARM + 0.05;
    return [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Cross turned", v: `${r0(cross(w, m))}°`, c: "out" }, { k: "Pin", v: inside ? "in a slot" : "outside", c: "ink" }];
  },
  anatomy: [
    MOTOR,
    { tag: "crank", name: "Crank", job: "A Beam 9 locked to the motor's axle. One end carries the pin, 5 holes (40 mm) from the axle.", whole: true },
    { tag: "pin", name: "Pin", job: "A long axle-pin with two bushes. It has to be two holes long, because the slots are in two layers." },
    { tag: "back", name: "Round back", job: "Two Beam 7s, and on the side away from the pin three posts. Their five rounded ends stand almost on one circle, as big as the corner of the cross leaves room for. The side with the pin is open, so the arms can pass." },
    { tag: "cross", name: "Cross", job: "Two pairs of Beam 11s, one pair across the other. The gap in each pair makes two slots, one hole wide.", whole: true },
    { tag: "brake", name: "Brake", job: "A Beam 7 with a small wheel as a weight at its end. It leans on another small wheel, on the cross's axle, and rubs on its tyre. That stops the cross from swinging on after a step.", whole: true },
    FRAME(),
  ],
  uses: {
    examples: [
      ["Film projectors", "The film has to stand still while each picture is shown. A Geneva drive pulls it on by one picture, 24 times a second."],
      ["Packaging machines", "A round table turns by one place and waits while boxes are filled at one place and closed at the next."],
      ["Tool changers", "Some machine tools keep their drills and cutters in a ring, and a Geneva drive brings the next one round."],
    ],
    history: "The name comes from the watchmakers of Geneva. In a watch, a small wheel of this kind with one slot closed stopped the owner from winding the spring too far.",
  },
  build: () => {
    const b = new Build().frame(AXLE[0], 13, 6);
    b.step("Bearing", "Lay one small L-beam in front of the long beam and one behind it, with their corners on hole 11, short legs up and long legs pointing right. Two long pins through holes 11 and 12 hold all three together. The two holes at the top, one behind the other, will carry the axle of the cross.");
    for (const z of [-1, 1]) b.add("lbeam", [HUB[0], Y0, z], { rot: orient([0, 1, 0], [1, 0, 0]), args: { a: 2, b: 4, color: C.yellow } });
    b.longPin([HUB[0], Y0, 0]).longPin([HUB[0] + 1, Y0, 0]);

    b.step("Crank", "Push the axle through hole 4 into the motor. Slide the Beam 2 on by its cross hole, then the Beam 9 by its fourth hole, and pin the two together: now the crank turns with the motor. Put a long axle-pin in each end of the Beam 9, with two bushes on it. The one further from the axle is the crank pin. Turn the crank until that one points left.")
      .driveAxle(AXLE[0], 5)
      .add("beam2", onCrank(0, 0, 1), { rot: turn(CRANK0) }).beam(9, onCrank(-3, 0, 2), turn(CRANK0), C.black, "crank").pin(onCrank(1, 0, 1.5));
    for (const u of [ARM, -3]) b.add("axlePin3", onCrank(u, 0, 3), {}, u > 0 ? "pin" : undefined).bush(onCrank(u, 0, 3)).bush(onCrank(u, 0, 4));

    b.step("Round back", "Slide two Beam 7s onto the axle by their middle holes, upright, and a Beam 2 in front by its cross hole, pointing down. A long pin through the Beam 2 locks all three to the axle. Lay the H-frame beside the Beam 2, on the side away from the crank pin. Two long pins hold it to the Beam 7s. The two outer ones carry two Beam 1s each and end in the air.");
    for (const z of [3, 4]) b.beam(7, onCrank(0, -3, z), turn(CRANK0 + Q), C.azure, z === 4 ? "back" : undefined);
    b.add("beam2", onCrank(0, 0, 5), { rot: turn(CRANK0 + Q) }).longPin(onCrank(0, 1, 4)).add("hframe", onCrank(-1, 0, 5), { rot: turn(CRANK0) });
    for (const v of [-2, 2]) {
      b.longPin(onCrank(0, v, 4)).longPin(onCrank(-2, v, 4));
      for (const z of [3, 4]) b.beam(1, onCrank(-2, v, z), [0, 0, 0], C.black);
    }

    b.step("Axle and brake", "Push the long axle through the front bearing hole, through a bush held in the gap between the L-beams, and through the back one. The bush keeps it from sliding out. Put the small wheel on behind, and leave 5 holes' length of the axle sticking out in front. It must turn easily. Then the brake: push the smooth axle-pin into the cross hole at the end of the back L-beam and hang the Beam 7 on it. Fix the second small wheel to its other end with the blue axle-pin, at the back, as a weight. Lean the beam to the left, onto the tyre of the first wheel.")
      .axle(9, [...HUB, 2]).bush([...HUB, 0]).add("wheel", [...HUB, -2], { args: { d: 24, w: 7 } }, "drum")
      .add("smoothAxlePin", [HUB[0] + 3, Y0, -1.5]).beam(7, [HUB[0] + 3, Y0, -2], turn(BRAKE), C.azure, "brake")
      .add("axlePin", [...at([HUB[0] + 3, Y0], 6, BRAKE), -2.5], { rot: [0, Math.PI, 0] }).add("wheel", [...at([HUB[0] + 3, Y0], 6, BRAKE), -3], { args: { d: 24, w: 7 } });

    b.step("First two arms", "Push a long pin into each end hole of a Beam 3, one hole deep, so that two holes' length sticks out in front. Press the middle hole of a Beam 11 onto the tip of each pin, side by side: a gap one hole deep stays between them and the Beam 3. Then slide the Beam 3 onto the axle by its middle hole, up to the L-beam.");
    b.beam(3, onCross(-1, 0, 2), turn(CROSS0), C.yellow);
    for (const u of [-1, 1]) b.beam(11, onCross(u, -5, 4), turn(CROSS0 + Q), C.magenta, u > 0 ? "cross" : undefined).longPin(onCross(u, 0, 3));

    b.step("Two more arms", "Slide two Beam 11s into that gap, across the first two. Lay the two small L-beams on the front, with their corners on two opposite crossings, and push six long pins through: four at the crossings and two between them. The L-beams keep the cross square. Last, press a Beam 2 onto the axle by its cross hole and pin it to one of them, so the cross turns with its axle. Turn it until the corner between two arms faces the motor's axle, then turn the crank by hand, all the way round.");
    for (const v of [-1, 1]) b.beam(11, onCross(-5, v, 3), turn(CROSS0), C.magenta);
    for (const s of [1, -1]) b.add("lbeam", onCross(s, s, 5), { rot: turn(CROSS0 + (s > 0 ? Math.PI : 0)), args: { a: 2, b: 4, color: C.yellow } });
    for (const v of [-1, 1]) for (const u of [-1, 0, 1]) b.longPin(onCross(u, v, 4));
    b.add("beam2", onCross(0, 0, 6), { rot: turn(CROSS0) }).pin(onCross(1, 0, 5.5));
    return b.done("geneva", "Geneva drive", { pos: [11, 14, 32], target: [6, 7.8, 1] });
  },
};
export default mechanism;
