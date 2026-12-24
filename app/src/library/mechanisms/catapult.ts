import { PLASTIC as C } from "../../parts/materials";
import type { V3 } from "../../projects/types";
import { Build, turn, Y0, type XY } from "../build";
import { handA, MOTOR, motor, pointAt, r0, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** Where the arm lies before a throw: sloping down to the right, its tip on the table. */
const REST = (-34.5 * Math.PI) / 180, ACROSS: V3 = [Math.cos(REST), Math.sin(REST), 0], UP: V3 = [-Math.sin(REST), Math.cos(REST), 0];
/** Hole d along the arm, counted from the axle, and n holes off it on the side it swings towards. */
const on = (d: number, n = 0): XY => [3 + ACROSS[0] * d + UP[0] * n, Y0 + ACROSS[1] * d + UP[1] * n];
/** Up 80° and back. The hub usually starts and stops a motor gently; 10000 is as sudden as it can. */
const swing = (speed: number) => run(`# acceleration and deceleration: 10000 is the most sudden start and stop there is\nawait motor.run_for_degrees(port.A, -80, ${speed}, acceleration=10000, deceleration=10000)\nawait runloop.sleep_ms(1500)\nawait motor.run_for_degrees(port.A, 80, 100)`);

const mechanism: Mechanism = {
  id: "catapult", name: "Catapult", cat: "Robot tools", engine: "dynamic",
  oneLiner: "A long arm swings a ball up and stops. The ball flies on.",
  how: ["The ball lies in a cup 92 mm from the axle. The longer the arm, the faster its end moves: at 800° a second the ball does 1.3 metres a second.", "The motor stops the arm, but nothing stops the ball. It leaves the cup and keeps going, the way it was moving at that moment.", "From then on only gravity acts on it, and bends its path down to the table."],
  formula: "distance ≈ speed² ÷ g = 1.3² ÷ 9.8 ≈ 0.17 m",
  tryThis: "Change the speed in the first program from 800 to 600. How much shorter is the throw? Then go back to 800, and change −80 to −60 and the 80 after it to 60: the arm stops sooner, and the ball goes up more steeply.",
  note: "The formula is for a throw at 45° that lands as high as it started. This ball starts higher than it lands, so it gets further. The live distance counts the rolling after the landing too.",
  combines: ["gearup"],
  hand: handA(-80, 0, "Motor A (arm)"),
  programs: [
    { title: "Throw", desc: "Swing the arm up 80° at 800° a second, stop, then bring it back.", code: swing(800) },
    { title: "Half the speed", desc: "The same swing at 400° a second. The ball comes down close to the motor.", code: swing(400) },
    { title: "Too slow to throw", desc: "At 100° a second the ball stops together with the arm, and rides back down in its cup.", code: swing(100) },
  ],
  readouts: (w, m) => {
    const b = pointAt(w, m, "ball", [0, 0, 0]), s = m.project.placements[m.tags.ball].pos;
    return [{ k: "Arm turned", v: `${r0(-motor(w))}°`, c: "in" }, { k: "Ball above the table", v: `${r0((b.y - 19 / 16) * 8)} mm`, c: "out" }, { k: "Ball moved sideways", v: `${r0(Math.hypot(b.x - s[0], b.z - s[2]) * 8)} mm`, c: "ink" }];
  },
  anatomy: [MOTOR,
    { tag: "stop", name: "Tall stop", job: "Keeps the ball from sliding off the end while the arm swings, and guides it as it leaves." },
    { tag: "back", name: "Low stop", job: "Keeps the ball from rolling down to the axle when the arm is up. It is low, so the ball can fly away over it." },
    { tag: "arm", name: "Arm", job: "A Beam 15 locked to the motor's axle. At its end a second beam runs beside it, one hole away: the ball lies in the groove between them.", whole: true },
    { tag: "ball", name: "Ball", job: "Loose: only the cup, gravity and the table move it." },
    { tag: "frame", name: "Frame", job: "Holds the motor up and the axle straight.", whole: true }],
  trace: [{ tag: "ball", hole: [0, 0, 0] }],
  dynamics: { contact: ["armArm", "wall", "stop", "back", "ball"] },
  uses: {
    examples: [["Clay target throwers", "A spring-loaded arm flings clay discs into the air for shooting practice."], ["Ball throwers for dogs", "A long plastic arm with a cup at its end: the cup moves faster than the hand that swings it."], ["Lacrosse sticks", "The ball lies in a net on a long handle, and leaves it when the player checks the swing."]],
    history: "The first catapults we know of were made about 2,400 years ago for Dionysius the Elder, who ruled Syracuse in Sicily. They were probably large bows on a stand. Machines that threw stones with a single arm turn up in later Roman accounts.",
  },
  build: () => {
    const put = (d: number, z: number, n = 0): V3 => [...on(d, n), z];
    const b = new Build().frame(3, 7);
    b.step("Arm", "Push the axle through the middle hole of the beam into the motor, until 2 holes of it are left in front. Slide the Beam 2 on by its cross hole. Put the end hole of the Beam 15 on the rest of the axle and pin it to the Beam 2: now the arm can only turn with the motor. Let it hang down to the right, its tip on the table.")
      .driveAxle(3, 2).crank(3, 14, REST, 1, "arm", Y0, C.black);
    // the cup: an L-beam at each end of it, and a second beam in front, one hole away from the arm
    b.step("Cup", "Count the arm's holes from the axle. One L-beam has its corner on hole 14, its long leg up and its short leg on hole 15. The other has its corner on hole 10, its short leg up and its long leg lying along the arm towards the axle. Lay the Beam 7 over both, on holes 9 to 15, and push long pins through all three layers at holes 9, 10, 14 and 15. Holes 11, 12 and 13 stay open: that is the cup.")
      .add("lbeam", put(13, 3), { rot: turn(REST), args: { a: 2, b: 4, color: C.yellow } }, "stop")
      .add("lbeam", put(9, 3), { rot: orient(UP, [-ACROSS[0], -ACROSS[1], 0]), args: { a: 2, b: 4, color: C.yellow } }, "back")
      .beam(7, put(8, 4), turn(REST), C.azure, "wall");
    for (const d of [8, 9, 13, 14]) b.join(on(d), 2, 4);
    b.step("Ball", "Lay the ball in the cup. It sinks a little into the groove between the two beams, and rolls against the tall stop because the arm slopes that way. Lift the arm slowly by hand: the ball stays in. It takes a sudden stop to throw it. It flies to the left, so keep that side clear.")
      .add("ball", put(11.36, 3, 1.51), {}, "ball");
    return b.done("catapult", "Catapult", { pos: [8, 24, 56], target: [0, 8, 2] });
  },
};
export default mechanism;
