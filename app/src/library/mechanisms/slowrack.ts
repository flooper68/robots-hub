import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { handA, MOTOR, motor, r0, r1, run, slideOf, turnOf, way, type Mechanism } from "../mech/kit";

const MOTOR_TURN = 12.8; // mm: a turn of the 12-tooth pinion moves the rack 12 teeth of 3.2 mm = 38.4 mm; 12 → 36 makes that a third
const L35 = { rot: [0, 0, Math.PI] as [number, number, number], args: { a: 3, b: 5, color: C.darkGrey } }; // short leg to the left, long leg down

const mechanism: Mechanism = {
  id: "slowrack", name: "Geared-down rack", cat: "Lift & slide",
  oneLiner: "A pair of gears before the pinion makes the rack slower, stronger and easier to place.",
  how: ["12 teeth drive 36, so the second axle turns three times slower than the motor.", "The pinion, another 12, sits on that second axle and pushes the rack 38.4 mm for each of its own turns.", "One motor turn moves the rack a third of that, 12.8 mm, with nearly three times the push."],
  formula: "travel = motor turns × (12 ÷ 36) × 38.4 mm = 12.8 mm a turn",
  tryThis: "Turn the motor to 360°: the rack moves 12.8 mm. In the plain rack and pinion, the same turn moves it 38.4 mm.",
  note: "The teeth in the model fit without play. Real ones have a little, so after a change of direction the motor turns some degrees before the rack follows. To stop at the same place every time, always arrive from the same side.",
  combines: ["rack", "gear", "guide"],
  hand: handA(-450, 450),
  programs: [
    { title: "Ten millimetres", desc: "Works out the motor angle for 10 mm, goes there and comes back.", code: run(`mm = 10\ndegrees = round(mm / ${MOTOR_TURN} * 360)\nprint(mm, "mm needs", degrees, "degrees")\nawait motor.run_for_degrees(port.A, degrees, 300)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -degrees, 300)`) },
    { title: "One millimetre at a time", desc: "Ten small steps of about 28° each, then back in one go.", code: run(`now = 0\nfor mm in range(1, 11):\n    goal = round(mm / ${MOTOR_TURN} * 360)\n    await motor.run_for_degrees(port.A, goal - now, 200)\n    now = goal\n    print(mm, "mm:", goal, "degrees")\n    await runloop.sleep_ms(300)\nawait motor.run_for_degrees(port.A, -now, 300)`) },
    { title: "One motor turn", desc: "Half a turn to the left, then one whole motor turn: the rack moves 12.8 mm to the right and the big gear a third of a turn. Then back to the middle.", code: run(`await motor.run_for_degrees(port.A, -180, 300)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 360, 300)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 300)`) },
  ],
  readouts: (w, m) => {
    const mm = slideOf(w, m, "slider"), side = Math.abs(mm) < 0.05 ? "" : mm < 0 ? " left" : " right", a = turnOf(w, m, "in"), b = turnOf(w, m, "mid");
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "36 and pinion", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "ink" }, { k: "Rack", v: `${r1(Math.abs(mm))} mm${side}`, c: "out" }];
  },
  anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor's axle. It drives the big gear.", whole: true }, { tag: "mid", name: "36 and pinion", job: "Two gears on one axle, so they turn together. The 36 takes the motor's turning; the 12 in front of it, the pinion, pushes the rack.", whole: true }, { tag: "slider", name: "Rack and slider", job: "The rack is pinned on top of a 15-hole beam, and the two slide as one.", whole: true }, { tag: "frame", name: "Frame and track", job: "The slider runs along the lower beam. A post in front and one behind at each end keep it upright, and a one-hole spacer above stops it lifting.", whole: true }],
  uses: {
    examples: [["Metal lathes", "The big hand wheel turns a pinion through a pair of gears. The pinion runs along a rack under the lathe's bed and carries the cutting tool with it."], ["Sliding gates", "A motor with a gearbox turns a pinion at the gatepost, and a long rack on the gate is pushed past it."], ["Microscopes", "The fine-focus knob works through extra gearing, so a full turn moves the stage only a fraction of a millimetre."]],
  },
  build: () => new Build().frame(4, 13, 7)
    .step("Back of the track", "Lay the short leg of each L-beam along the front of the long beam, its corner to the right: over the third hole on the left, over the last hole on the right. Pin the other two holes; the long legs hang down. Push a long pin from the front into each corner, and one into the fourth hole down. A one-hole spacer goes on each top pin and the 11-hole beam on the lower two: that is the rail.")
    .add("lbeam", [2, Y0, 1], L35).pin([1, Y0, 0.5]).pin([0, Y0, 0.5])
    .add("lbeam", [12, Y0, 1], L35).pin([11, Y0, 0.5]).pin([10, Y0, 0.5])
    .longPin([2, Y0, 2]).longPin([12, Y0, 2]).longPin([2, Y0 - 3, 2]).longPin([12, Y0 - 3, 2])
    .beam(1, [2, Y0, 2]).beam(1, [12, Y0, 2]).beam(11, [2, Y0 - 3, 2], [0, 0, 0], C.black, "rail")
    .step("Motor gear", "Push the axle through the long beam into the motor, and put the first small gear on it, close to the beam.")
    .driveAxle(4, 1).gear(12, [4, Y0, 1], "in")
    .step("Big gear and pinion", "Pin the three-hole beam behind the long one, next to the motor: the second axle turns in two holes, one behind the other, and stays straight. Put the big gear on it first, in mesh with the small one, then the pinion. The bush at the back stops the axle sliding out. Turn the small gear three times: the big one goes round once.")
    .beam(3, [7, Y0, -1], [0, 0, 0], C.darkGrey, "back").pin([8, Y0, -0.5]).pin([9, Y0, -0.5])
    .axle(5, [7, Y0, 0]).bush([7, Y0, -2]).gear(36, [7, Y0, 1], "mid").gear(12, [7, Y0, 2], "pinion")
    .step("Rack on its slider", "Lay the 15-hole beam flat and pin the rack on top of it, teeth up, with a pin at each end. Slide the two in from the front, onto the rail and under the pinion, with the same length sticking out on both sides. Nudge the rack sideways until its teeth slip between the pinion's.")
    .beam(15, [0, Y0 - 2, 2], [Q, 0, 0], C.azure, "slider")
    .pin([1, Y0 - 1.5, 2], "y").pin([13, Y0 - 1.5, 2], "y").add("rack", [7, Y0 - 1, 2], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
    .step("Front posts", "Press a five-hole beam onto the ends of the long pins on each side. Now the rack can only go left and right. Turn the motor's small gear with your fingers: the rack should creep along without sticking. If it sticks, ease the posts forward a little.")
    .beam(5, [2, Y0 - 4, 3], [0, 0, Q], C.darkGrey).beam(5, [12, Y0 - 4, 3], [0, 0, Q], C.darkGrey)
    .done("slowrack", "Geared-down rack", view(7, 7, 30)),
};
export default mechanism;
