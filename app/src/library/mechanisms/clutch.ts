import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, turnOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
  id: "clutch", name: "Slipping clutch", cat: "Turn & time", engine: "dynamic",
  oneLiner: "A belt that lets go when something jams, so the motor isn't stopped and nothing breaks.",
  how: ["The belt holds the two pulleys only by friction. That is enough to swing the light arm round.", "When the arm hits the stop, the far pulley can't turn any more. The motor pulls harder until the belt slides in its groove.", "The motor keeps turning, and the arm is pressed against the stop only as hard as the belt can grip."],
  formula: "motor's turn = arm's turn + slip (the pulleys are the same size)",
  tryThis: "On the real one, hold the arm gently with a finger, anywhere on its way round. The belt slips there too, and you can feel how hard it grips.",
  note: "On screen the belt always lets go at the same force, and it is drawn without moving. How hard a real belt grips depends on how far it is stretched and how clean it is, and it creeps a little even when nothing jams.",
  combines: ["belt", "gear"],
  hand: handA(),
  programs: [
    { title: "Nothing in the way", desc: "The arm swings 45° towards the stop and back without touching it. The belt grips, and both pointers move together.", code: run(`await motor.run_for_degrees(port.A, 45, 90)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -45, 90)`) },
    { title: "Into the stop", desc: "The motor makes two turns. The arm is stopped after about 60°, and the belt slips for the rest.", code: run(`await motor.run_for_degrees(port.A, 720, 240)\nprint("motor turned", motor.relative_position(port.A))`) },
    { title: "Jam, then back", desc: "One turn into the stop, then one turn back. The arm sets off as soon as the motor reverses, and goes round until it meets the stop from the other side.", code: run(`await motor.run_for_degrees(port.A, 360, 240)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -360, 240)`) },
  ],
  readouts: (w, m) => {
    // the motor counts clockwise as plus, the model's turns the other way
    const arm = -turnOf(w, m, "arm"), slip = -turnOf(w, m, "in") - arm;
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Arm", v: `${r0(arm)}°`, c: "out" }, { k: "Motor ahead of arm", v: `${r0(slip)}°`, c: Math.abs(slip) > 3 ? "warn" : "ink" }];
  },
  anatomy: [
    MOTOR,
    { tag: "in", name: "Driving pulley", job: "Locked on the motor's axle, like the short pointer: they always turn with the motor.", whole: true },
    { tag: "belt", name: "Belt", job: "The clutch. The large yellow one, 33 mm across before it is stretched. It grips by friction and slides when pulled too hard." },
    { tag: "out", name: "Far pulley", job: "Locked on the arm's axle. The belt pulls it round.", whole: true },
    { tag: "armArm", name: "Arm", job: "Turns with the far pulley until it meets the stop." },
    { tag: "stop", name: "Stop", job: "Two long pins hold it to the frame, so it can't turn or give way." },
    { tag: "bearing", name: "Second beam", job: "Gives the arm's axle a second hole to run in, so the belt can't pull it crooked." },
    FRAME("The beam everything is fixed to, and the open frame it stands on."),
  ],
  dynamics: { contact: ["armArm", "stop"], clutch: ["out"] },
  uses: {
    examples: [
      ["Cordless drills", "The numbered ring sets how hard a clutch holds. When the screw is tight enough, the clutch lets go and the bit stops turning."],
      ["Fishing reels", "The drag is a slipping clutch. When a big fish pulls hard, the spool slips and gives out line, so the line doesn't snap."],
      ["Gears with a clutch inside", "Some building-set gears have a centre that slips under load. Neither of these two sets has one: the blue 20-tooth gear, called a clutch gear, has a round hole and turns freely on an axle. It is made for gearboxes."],
    ],
  },
  // pulleys and half bushes as in belt.ts: pulley in the front half of layer 1, the arm in layer 2, what locks it to the axle in layer 3
  build: () => {
    const b = new Build().frame(3, 13)
      .step("Second hole for the arm's axle", "Pin the short beam behind the long one, just right of the motor. The arm's axle will run through both, so the belt can't pull it crooked.")
      .beam(3, [6, Y0, -1], [0, 0, 0], C.darkGrey, "bearing").pin([6, Y0, -0.5]).pin([8, Y0, -0.5])
      .step("Driving pulley", "Push the axle through the beam into the motor. Slide on the half bush, then the pulley: the half bush keeps the pulley's rim off the beam.")
      .driveAxle(3, 3).add("halfBush", [3, Y0, 0.75]).add("pulley", [3, Y0, 1.25], {}, "in")
      .step("Far pulley", "Push the axle through both beams. A bush goes on behind, a half bush and the pulley in front. Leave a hair of play: it should spin freely with a flick.")
      .axle(6, [7, Y0, 0.5]).bush([7, Y0, -2]).add("halfBush", [7, Y0, 0.75]).add("pulley", [7, Y0, 1.25], {}, "out")
      .step("Belt", "Lay the large yellow belt in the groove of one pulley and stretch it over the other. Turn one pulley by hand and the other follows. Hold that one still, and you feel the belt slip.")
      .add("belt", [3, Y0, 1.25], { args: { len: 4, r: 1.46, color: C.yellow } }, "belt")
      .step("Stop", "Put each long pin through the stop, then a one-hole spacer, then the frame. The stop's free end points at the arm's axle.")
      .beam(3, [9, Y0, 2], [0, 0, 0], C.magenta, "stop");
    for (const x of [10, 11]) b.beam(1, [x, Y0, 1], [0, 0, 0], C.darkGrey).longPin([x, Y0, 1]);
    b.step("Pointer and arm", "Put a bush and the short pointer (a Beam 2) on the motor's axle. Pin the arm behind the other short beam and slide both onto the far axle: the arm's end hole turns on the axle, and the short beam's cross hole locks it. Point both straight up, letting the belt slip if you need to.")
      .bush([3, Y0, 2]).add("beam2", [3, Y0, 3], { rot: [0, 0, Q], args: { color: C.azure } }, "inPtr");
    b.crank(7, 2, Q, 3, "arm", Y0, C.azure, true);
    return b.done("clutch", "Slipping clutch", view(6.5, 7, 26));
  },
};
export default mechanism;
