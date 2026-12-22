import { PLASTIC as C } from "../../parts/materials";
import { Build, turn, view, Y0, type XY } from "../build";
import { FRAME, handA, mod360, MOTOR, motor, pointOf, r0, run, type Mechanism } from "../mech/kit";

/** The cam's axle, and the pin the lever swings on, 8 holes to its right. At rest the lever lies on the round end of the cam: their middles are 0.9 hole apart. */
const AXLE: XY = [4, Y0], PIVOT: XY = [12, Y0], REST = Math.asin(0.9 / 8);

const mechanism: Mechanism = {
  id: "cam", name: "Cam and follower", cat: "Turn & time", engine: "dynamic",
  oneLiner: "A turning bump lifts a lever once every turn.",
  how: ["The cam is a part that sticks out on one side of its axle.", "The lever lies on it by its own weight and follows it up and down.", "The cam's shape decides when the lever rises, how high, and how long it stays."],
  formula: "lift = cam's reach = √(3² + 1²) = 3.2 holes = 25 mm",
  tryThis: "Turn the cam slowly through one whole turn. The lever rises over about 130°, drops over about 65°, and lies still for the rest. Turn the cam backwards: now the rise is the quick one.",
  combines: ["crank", "ratchet"],
  hand: handA(-720, 720, "Motor A (cam)"),
  programs: [
    { title: "Four lifts", desc: "Four turns, four lifts. Each time the lever goes up slowly and comes down twice as fast.", code: run(`await motor.run_for_degrees(port.A, 4 * 360, 180)`) },
    { title: "Backwards", desc: "The other side of the cam comes first, so the lever goes up fast and comes down slowly.", code: run(`await motor.run_for_degrees(port.A, -4 * 360, 180)`) },
    { title: "Eight steps", desc: "45° at a time. Three steps lift the lever, two let it down, and the other three don't move it.", code: run(`for step in range(8):\n    await motor.run_for_degrees(port.A, 45, 90)\n    await runloop.sleep_ms(700)`) },
  ],
  readouts: (w, m) => {
    const [px, py] = pointOf(w, m, "lever", [0, 0, 0]), [ex, ey] = pointOf(w, m, "lever", [12, 0, 0]);
    // how far the axle is from the middle line of the lever, less what it is at rest
    const off = Math.abs((ex - px) * (AXLE[1] - py) - (ey - py) * (AXLE[0] - px)) / 12;
    return [{ k: "Cam", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Lift at the cam", v: `${r0(Math.max(0, off - 0.9) * 8)} mm`, c: "ink" }, { k: "Lever end up", v: `${r0(Math.max(0, ey - Y0 - 12 * Math.sin(REST)) * 8)} mm`, c: "out" }];
  },
  anatomy: [MOTOR, { tag: "cam", name: "Cam", job: "An L-beam 2×4, locked on the motor's axle by the cross hole at the end of its long leg. The short leg at the far end is the bump.", whole: true }, { tag: "lever", name: "Follower", job: "A Beam 13 that swings on a smooth pin at its right end. Only its weight keeps it on the cam. The cam pushes 8 holes from the pin and the free end is 12 away, so that end moves 1.5 times as far.", whole: true }, FRAME()],
  uses: {
    examples: [["Car engines", "Cams on a turning shaft push the valves open at the right moment. Springs, not weight, close them again."], ["Music boxes", "Pins on a turning drum lift the teeth of a steel comb and let them go. Each tooth sounds one note."], ["Automata and toys", "Cams of different shapes on one shaft make a figure nod, wave and walk."]],
    history: "The engineer Ismail al-Jazari described machines and automata moved by cams and pegs on turning axles in his book of 1206.",
  },
  build: () => new Build().frame(AXLE[0], 15)
    .step("Cam", "Push the axle through the fifth hole from the left, into the motor behind it. Press the L-beam onto its front end by the cross hole, with the long leg hanging down and the short one pointing right. Turn it by hand: it goes all the way round without touching anything.").driveAxle(AXLE[0], 1).add("lbeam", [AXLE[0], Y0 - 3, 1], { args: { a: 2, b: 4, color: C.yellow } }, "cam")
    .step("Follower", "Push a smooth pin into the third hole from the right. Hang the last hole of the Beam 13 on it and lay the beam on the round end of the cam. Lift the free end and let go: it has to fall back by itself. If it sticks, pull it a hair away from the black beam.").beam(13, [...PIVOT, 1], turn(Math.PI - REST), C.azure, "lever").join(PIVOT, 0, 1)
    .done("cam", "Cam and follower", view(6, 8, 30)),
};
export default mechanism;
