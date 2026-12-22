import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, type Model } from "../build";
import { orient } from "../orient";
import { deg, handA, MOTOR, pointAt, r0, run, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

// The front axle of a car lying on the table as it is in a car. Forward is −z, away from you; left is left.
// The motor lies on its back, so its rotor is the left wheel's upright pivot.
/** The two pivots, 8 holes apart, and the height of the front axle's beam. */
const LEFT = 3, TRACK = 8, RIGHT = LEFT + TRACK, AXLE = 5.5;

/** How far a wheel is steered, in degrees, to the right positive: the way its arm's long leg points. */
const steered = (w: World, m: Model, tag: string) => { const a = pointAt(w, m, tag, [0, 0, 0]), b = pointAt(w, m, tag, [0, 3, 0]); return deg(Math.atan2(b.x - a.x, a.z - b.z)); };
/** How far behind the front axle the lines through the two wheels' axles cross, in holes. */
const crossing = (l: number, r: number) => { const c = (a: number) => 1 / Math.tan((Math.abs(a) * Math.PI) / 180); return TRACK / Math.abs(c(l) - c(r)); };

const mechanism: Mechanism = {
  id: "ackermann", name: "Ackermann steering", cat: "Linkages",
  oneLiner: "In a bend the inner wheel has to turn more: two leaning arms and a rod do it.",
  how: [
    "In a bend the inner wheel follows a smaller circle than the outer one, so it has to be turned further. Otherwise one of them scrapes sideways.",
    "Each front wheel turns on its own pivot and has an arm that points back and leans in towards the middle. One tie rod joins the two arms.",
    "Because the arms lean, the same push on the rod turns them by different angles. The inner wheel's arm always turns further, whichever way you steer.",
  ],
  formula: "1 ÷ tan(outer) − 1 ÷ tan(inner) = distance between the pivots ÷ wheelbase",
  tryThis: "Steer the left wheel 20° to the right: the right wheel, now the inner one, turns 24°. Then steer the left wheel 20° to the left: it is the inner one now, and the right wheel turns only 17°.",
  note: "Four bars only come close to the formula. The lines through the two wheels' axles should always cross on the line of the rear axle. Here they cross about 14 cm behind the front axle in a gentle bend and 10 cm in the tightest one, so a car with its rear axle in between would scrape a little.",
  combines: ["drocker", "rack", "diff"],
  hand: handA(-33, 25, "Motor A (left wheel)"),
  programs: [
    { title: "Left, right", desc: "All the way to the left, to the right, and straight again. Watch which wheel turns further.", code: run(`await motor.run_for_degrees(port.A, -33, 40)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, 58, 40)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -25, 40)`) },
    { title: "Tighter and tighter", desc: "The left wheel turns to the right in three steps of 8°. The right wheel gets ahead of it by 1°, then 2°, then 7°.", code: run(`for step in range(3):\n    await motor.run_for_degrees(port.A, 8, 40)\n    await runloop.sleep_ms(1200)\nawait motor.run_for_degrees(port.A, -24, 40)`) },
  ],
  readouts: (w, m) => {
    const l = steered(w, m, "left"), r = steered(w, m, "right"), way = (a: number) => (Math.abs(a) < 0.5 ? "straight" : `${r0(Math.abs(a))}° ${a > 0 ? "right" : "left"}`), bend = Math.min(Math.abs(l), Math.abs(r)) > 0.5;
    return [
      { k: "Left wheel", v: way(l), c: "in" }, { k: "Right wheel", v: way(r), c: "out" },
      { k: "Inner wheel turns more by", v: `${r0(Math.abs(Math.abs(l) - Math.abs(r)))}°`, c: "ink" },
      { k: "Axle lines cross", v: bend ? `${r0(crossing(l, r) * 0.8)} cm behind` : "nowhere: straight ahead", c: "ink" },
    ];
  },
  anatomy: [
    MOTOR,
    { tag: "axle", name: "Front axle", job: "Stays still and holds the two pivots 8 holes, 64 mm, apart." },
    { tag: "left", name: "Left arm", job: "Locked to the motor's axle, like the left wheel. Its pin is 3 holes back and 1 hole in.", whole: true },
    { tag: "right", name: "Right arm", job: "The left arm's mirror image, on an axle that turns freely.", whole: true },
    { tag: "rod", name: "Tie rod", job: "6 holes from pin to pin, 2 less than between the pivots. That is what makes both arms lean in.", whole: true },
    { tag: "wheelR", name: "Wheel", job: "Turns to the side with its arm, and rolls freely on a smooth pin." },
    { tag: "foot", name: "Frame", job: "Keeps the motor flat and the whole thing steady." },
  ],
  free: ["wheelL", "wheelR"],
  uses: {
    examples: [
      ["Lorries and tractors", "Many have a solid front axle with an arm on each wheel and one long tie rod: these same four bars."],
      ["Cars", "A rack pushes two short rods instead of one long one, so that each wheel can also move up and down. The arms are still set so that the inner wheel turns more."],
    ],
    history: "Georg Lankensperger, a carriage builder in Munich, gave each front wheel of a carriage its own pivot. His agent in London, Rudolph Ackermann, patented it there in 1818, and it has his name.",
  },
  build: () => {
    const b = new Build();
    b.step("Motor on its frame", "Lay the frame on the table, a long side away from you. Push two black pins into the top of that far side, one in the left corner and one in the 3rd hole from the left. Lay the large motor on them with its rotor up and its long body towards you: the pins go into the two holes on its underside left and right of the rotor. Its left edge rests on the frame's short side. Later, plug it into port A of the hub.")
      .foot(LEFT + 5, 5).pin([LEFT - 2, 1, 0], "y").pin([LEFT + 2, 1, 0], "y")
      .add("motorL", [LEFT, 4, 0], { rot: orient([0, 0, -1], [-1, 0, 0]), args: { port: "A" } }, "motor");
    b.step("Front axle", "Push two long pins into the top of the motor, left and right of the rotor. Press the long beam onto them until it lies on the rotor, with its 4th hole from the left over the rotor's cross hole. This beam is the car's front axle. Forward is away from you.")
      .add("longPin", [LEFT - 2, 4.5, 0], { rot: [Q, 0, 0] }).add("longPin", [LEFT + 2, 4.5, 0], { rot: [Q, 0, 0] })
      .beam(15, [0, AXLE, 0], [Q, 0, 0], C.black, "axle");
    const arm = (x: number, inward: 1 | -1, tag: string) => b.add("lbeam", [x, AXLE + 1, 3], { rot: orient([inward, 0, 0], [0, 0, -1]), args: { a: 2, b: 4, color: C.yellow } }, tag);
    b.step("Left arm", "Lay an L-beam on the front axle with its cross hole over the rotor, its long leg pointing at you and its short leg to the right. Push the Axle 6 down through the arm and the beam into the motor, until 1 hole, 8 mm, of it is left above the arm. If the arm doesn't point straight at you, turn the rotor by hand.");
    arm(LEFT, 1, "left").axle(6, [LEFT, 5, 0], "y");
    b.step("Right arm", "Put the bush on the end of the Axle 4, level with it, and push the axle up through the beam from below, 8 holes to the right of the first one. Set the second L-beam on top as a mirror image, its short leg pointing to the left. This arm turns freely.")
      .axle(4, [RIGHT, 6, 0], "y").add("bush", [RIGHT, AXLE - 1, 0], { rot: [Q, 0, 0] });
    arm(RIGHT, -1, "right");
    b.step("Tie rod", "Push a smooth pin into the end hole of each short leg from above, and press the Beam 7 onto both. With the rod in place the arms point straight back, and neither can turn without the other. Turn one by hand and feel it.");
    for (const x of [LEFT + 1, RIGHT - 1]) b.add("smoothPin", [x, AXLE + 1.5, 3], { rot: [Q, 0, 0] });
    b.beam(7, [LEFT + 1, AXLE + 2, 3], [Q, 0, 0], C.azure, "rod");
    b.step("Wheels", "Push a connector onto the top of each axle, down to the arm, with its round hole facing left and right. Push a smooth axle pin into it from the outside, and a small wheel onto the pin. The wheels roll freely, and steer with their arms.");
    for (const [x, out, tag] of [[LEFT, -1, "wheelL"], [RIGHT, 1, "wheelR"]] as const) {
      const rot = orient([0, 1, 0], [0, 0, out]); // its own axis points outwards
      b.add("angle", [x, AXLE + 3, 0], { rot: orient([1, 0, 0], [0, 0, 1]), args: { deg: 0 } })
        .add("smoothAxlePin", [x + out * 0.5, AXLE + 3, 0], { rot })
        .add("wheel", [x + out, AXLE + 3, 0], { rot, args: { d: 24, w: 7 } }, tag);
    }
    return b.done("ackermann", "Ackermann steering", { pos: [9.5, 32, 21], target: [8, 4, 3.5] });
  },
};
export default mechanism;
