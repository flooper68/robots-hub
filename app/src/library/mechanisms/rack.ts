import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { handA, MOTOR, motor, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";

const TOOTH_MM = 3.2, PER_TURN = 12 * TOOTH_MM; // each tooth of the pinion moves the rack one tooth: 38.4 mm a turn
const ROW = Y0 - 1; // the track, one hole below the pinion

const mechanism: Mechanism = {
  id: "rack", name: "Rack and pinion", cat: "Lift & slide",
  oneLiner: "Turns rotation into a straight line.",
  how: ["A turning gear (the pinion) pushes a straight toothed bar (the rack).", "Each tooth of the pinion moves the rack on by one tooth, 3.2 mm.", "The track leaves the rack only one way to go: left and right."],
  formula: "travel = turns × 12 teeth × 3.2 mm = 38.4 mm a turn",
  tryThis: "Turn the motor to 120°, then to 240°. Twice the angle, twice the distance: 12.8 mm, then 25.6 mm.",
  note: "The rack has 22 teeth, with a raised block at each end. On a real rack the pinion runs into the block about 32 mm from the middle and the motor stalls. The model doesn't know the blocks and would go on to 50 mm, so stay within 270° either way.",
  inForklift: { title: "The lift", note: "Steps 13–15 · Gear and rack", href: "#/play/15" },
  combines: ["guide", "slowrack"],
  hand: handA(-270, 270),
  programs: [
    { title: "Out and back", desc: "25 mm to the left and back to the middle.", code: run(`mm = 25\ndegrees = round(mm / ${PER_TURN} * 360)\nprint(mm, "mm needs", degrees, "degrees")\nawait motor.run_for_degrees(port.A, degrees, 300)\nawait runloop.sleep_ms(300)\nawait motor.run_for_degrees(port.A, -degrees, 300)`) },
    { title: "One whole turn", desc: "Half a turn to the right, then one whole turn: 38.4 mm from end to end. Then back to the middle.", code: run(`await motor.run_for_degrees(port.A, -180, 300)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 360, 300)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 300)`) },
    { title: "Tooth by tooth", desc: "Six steps of 30°: one tooth, 3.2 mm, each time. Then back.", code: run(`for tooth in range(1, 7):\n    await motor.run_for_degrees(port.A, 30, 200)\n    print("tooth", tooth, "- rack at", round(tooth * ${TOOTH_MM}, 1), "mm")\n    await runloop.sleep_ms(400)\nawait motor.run_for_degrees(port.A, -180, 300)`) },
  ],
  readouts: (w, m) => {
    const mm = slideOf(w, m, "slider"), way = Math.abs(mm) < 0.05 ? "" : mm < 0 ? " left" : " right";
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Rack", v: `${r1(Math.abs(mm))} mm${way}`, c: "out" }, { k: "Teeth moved", v: r1(Math.abs(mm) / TOOTH_MM), c: "ink" }];
  },
  anatomy: [MOTOR, { tag: "in", name: "Pinion", job: "The 12-tooth gear on the motor's axle. Its teeth push the rack's teeth.", whole: true }, { tag: "slider", name: "Rack and slider", job: "The rack is locked to a 15-hole beam, which slides between the two rows.", whole: true }, { tag: "frame", name: "Frame and track", job: "Two rows guide the slider above and below. The L-beams behind and the two short beams in front keep it from falling out.", whole: true }],
  uses: {
    examples: [["Car steering", "The steering wheel turns a pinion, which pushes a rack left or right to steer the front wheels."], ["Mountain railways", "A cogwheel under the train climbs a toothed rack between the rails, on slopes where plain wheels would slip."], ["Pillar drills", "The handle turns a pinion, and a rack carries the spinning drill down into the work."]],
    history: "The Pilatus Railway in Switzerland, opened in 1889, is the steepest rack railway in the world: up to 48% slope.",
  },
  build: () => new Build().frame(7)
    .step("Lower rail", "Pin a second long beam two holes below the first, with an L-beam behind them near each end: two pins into the lower beam, one into the upper. The gap between the two beams is the track.")
    .board(15, [-2], [2, 12])
    .step("Rack on its slider", "Join the rack to the third long beam with two axle pins, teeth up. Lay the beam in the gap from the front, its ends level with the other two, and hold it there.")
    .beam(15, [0, ROW, 0], [0, 0, 0], C.azure, "slider")
    .add("rack", [7, ROW, 1], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
    .add("axlePin", [2, ROW, 0.5]).add("axlePin", [12, ROW, 0.5])
    .step("Pinion", "Push the axle through the upper beam into the motor. Slide the gear onto it until it is level with the rack; nudge the rack sideways until the teeth slip into each other.")
    .driveAxle(7, 1).gear(12, [7, Y0, 1], "in")
    .step("Keepers", "Two short beams cross in front of the rack, each on two long pins with a one-hole spacer above and below the rack. Now it can only go left and right.")
    .keepers([4, 10], ROW)
    .done("rack", "Rack and pinion", view(7, 7, 30)),
};
export default mechanism;
