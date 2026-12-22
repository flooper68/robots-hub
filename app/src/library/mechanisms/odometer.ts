import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, run, turnBy, turnOf, type Mechanism } from "../mech/kit";

/** Whole and part turns of a tagged axle. */
const turns = (deg: number) => `${(Math.abs(deg) / 360).toFixed(2)} turns`;

const mechanism: Mechanism = {
  id: "odometer", name: "Odometer", cat: "Gears",
  oneLiner: "Three slow-downs in a row count the motor's turns, up to 27.",
  how: ["At each stage 12 teeth drive 36, so each pointer turns three times slower than the one to its left.", "Three stages multiply: 3 × 3 × 3 = 27 motor turns for one turn of the last pointer.", "The slow pointers remember what the fast one can't: it looks the same after every turn, but the last one shows how many there have been."],
  formula: "ratio = 3 × 3 × 3 = 27",
  tryThis: "Drag the motor somewhere without counting, then read dial 3: each third of the way round is nine motor turns.",
  note: "A mileage counter works in tens and shows digits. These gears work in threes and drive pointers, and all of the pointers creep along the whole time.",
  combines: ["gear2", "clock"],
  hand: handA(-9720, 9720),
  programs: [
    turnBy(9720, 900, "Once round the counter", "27 motor turns: dial 1 goes round nine times, dial 2 three times and dial 3 once."),
    { title: "Nine at a time", desc: "Nine motor turns, then a rest, three times over. At each rest every pointer but dial 3's is back where it started. Dial 3 has moved a third of a turn.", code: run(`for i in range(3):\n    await motor.run_for_degrees(port.A, 3240, 900)\n    await runloop.sleep_ms(1000)`) },
  ],
  readouts: (w, m) => [
    { k: "Motor", v: turns(turnOf(w, m, "in")), c: "in" }, { k: "Dial 1", v: turns(turnOf(w, m, "d1")), c: "ink" },
    { k: "Dial 2", v: turns(turnOf(w, m, "d2")), c: "ink" }, { k: "Dial 3", v: turns(turnOf(w, m, "d3")), c: "out" }],
  anatomy: [MOTOR,
    { tag: "in", name: "Motor's axle", job: "A 12 and the first pointer: one turn for each turn of the motor.", whole: true },
    { tag: "d1", name: "Dial 1", job: "One turn for every 3 of the motor, the other way round. Its 36 is driven, and its 12 drives the next stage.", whole: true },
    { tag: "d2", name: "Dial 2", job: "One turn for every 9 of the motor.", whole: true },
    { tag: "d3", name: "Dial 3", job: "One turn for every 27 of the motor.", whole: true },
    { tag: "face", name: "Front beam", job: "Holds the front ends of all four axles, so the gears can't push them apart. The pointers turn in front of it.", whole: true }, FRAME()],
  uses: {
    examples: [["Car odometers", "Before digital displays, number wheels sat side by side, and each full turn of one moved the next a tenth of a turn."], ["Water and gas meters", "Older ones have a row of small dials, each ten times slower than the one before. On many of them neighbours turn opposite ways, as they do here."]],
    history: "About 2,000 years ago the Roman engineer Vitruvius described a carriage with gears that dropped a pebble into a box for every mile travelled.",
  },
  build: () => new Build().frame(2, 15)
    .step("Post", "Pin the short leg of the L-beam to the front of the long beam, at its free end. Two short beams go in front of the L's long leg, on two long pins. The front beam will be pinned to this post.")
    .add("lbeam", [14, Y0, 1], { rot: [0, 0, Math.PI], args: { a: 2, b: 4, color: C.darkGrey } }, "post").pin([14, Y0, 0.5]).pin([13, Y0, 0.5])
    .beam(3, [14, Y0 - 2, 2], [0, 0, Q], C.darkGrey).beam(3, [14, Y0 - 2, 3], [0, 0, Q], C.darkGrey).longPin([14, Y0 - 1, 2]).longPin([14, Y0 - 2, 2])
    .step("First stage", "Push the long axle through the beam into the motor and slide a small gear up to the beam. On the next axle put a big gear, a small gear and a bush. The big gear meshes with the motor's small one. This axle, and the next two, will wobble until the front beam is on.")
    .axle(8, [2, Y0, 1.5]).gear(12, [2, Y0, 1], "in")
    .axle(6, [5, Y0, 2.5]).gear(36, [5, Y0, 1], "d1").gear(12, [5, Y0, 2]).bush([5, Y0, 3])
    .step("Second stage", "This time the bush goes on first. It holds the big gear one layer out, in line with the small gear before it.")
    .axle(6, [8, Y0, 2.5]).bush([8, Y0, 1]).gear(36, [8, Y0, 2], "d2").gear(12, [8, Y0, 3])
    .step("Third stage", "Two bushes, then the last big gear. Turn the motor's axle by hand: the last gear hardly moves.")
    .axle(6, [11, Y0, 2.5]).bush([11, Y0, 1]).bush([11, Y0, 2]).gear(36, [11, Y0, 3], "d3")
    .step("Front beam", "Slide it over the ends of all four axles and pin it to the post. Every axle now turns in two beams, with its gears between them, so it can't tilt or slide out.")
    .beam(13, [2, Y0, 4], [0, 0, 0], C.black, "face").pin([14, Y0, 3.5])
    .step("Pointers", "Push a two-hole beam onto each axle, pointing up, or as near as the teeth allow: a few degrees out is normal. Leave a hair's gap to the front beam so they turn freely. After 27 motor turns all four are back where they started.")
    .pointer(2, 5, "p0").pointer(5, 5, "p1").pointer(8, 5, "p2").pointer(11, 5, "p3")
    .done("odometer", "Odometer", view(7, 6.5, 32)),
};
export default mechanism;
