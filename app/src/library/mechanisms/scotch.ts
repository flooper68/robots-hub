import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, Q, Y0, type Model } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

const X0 = 2; // the crank's axle; at rest the pin points right, so the slot's middle is one hole further
const SLOT = X0 + 1, FIRST = 8, LAST = 12; // the two yellow beams that close the channel
/** The crank read from the model: its length in mm and its angle, and how far the middle of the slot is to the right of the axle. */
const now = (w: World, m: Model) => {
  const [ax, ay] = pointOf(w, m, "crank", [0, 0, 0]), [px, py] = pointOf(w, m, "crank", [1, 0, 0]);
  return { r: Math.hypot(px - ax, py - ay) * 8, cos: (px - ax) / Math.hypot(px - ax, py - ay), yoke: (pointOf(w, m, "yoke", [3, 0, 0])[0] - 1 - ax) * 8 };
};
/** A signed number of mm, as in the text: a real minus sign, and no −0.0. */
const mm = (v: number) => { const s = r1(Math.abs(v)); return `${v < 0 && s !== "0.0" ? "−" : ""}${s} mm`; };
const ends = (want: number) => (w: World, m: Model) => { const { yoke } = now(w, m); return Math.abs(yoke - want) < 0.3 ? undefined : `the yoke ends at ${yoke.toFixed(1)} mm, not ${want}`; };

const mechanism: Mechanism = {
  id: "scotch", name: "Scotch yoke", cat: "Linkages",
  oneLiner: "A pin going round in a straight slot pushes the slot from side to side.",
  how: [
    "The crank pin carries a small block. The block fits in an upright slot in the yoke.",
    "Up and down, the block slides in the slot and the yoke doesn't notice. Left and right, the yoke has to go along.",
    "So the yoke copies the sideways part of the pin's circle. No rod tilts, and both halves of the stroke are the same.",
  ],
  formula: "yoke = crank × cos(angle) = 8 mm × cos(angle)",
  tryThis: "Turn the crank to 60°. The pin has gone a third of the way round to the far side, but the yoke has moved only 4 of its 16 mm. The next 60° move it 8 mm, and the last 60° move it 4 again.",
  note: "In the model the block fits the slot exactly. A real block needs a little room to slide, so the yoke you build waits for a moment each time it turns back.",
  combines: ["crank", "cam"],
  hand: handA(),
  programs: [
    keepTurning(4000, 360),
    { title: "Quarter turns", desc: "Each quarter moves the yoke 8 mm. The crank and slider, with the same crank, moved 9 mm in the first quarter and 7 in the second.", code: run(`for q in range(4):\n    await motor.run_for_degrees(port.A, 90, 90)\n    await runloop.sleep_ms(800)`), check: ends(8) },
    { title: "Say where it will be", desc: "Half a turn in steps of 30°. The program works out the yoke's place and prints it. Compare it with the number the model shows.", code: run(`for angle in range(30, 181, 30):\n    await motor.run_for_degrees(port.A, 30, 90)\n    print(angle, "degrees:", round(8 * math.cos(math.radians(angle)), 1), "mm")\n    await runloop.sleep_ms(1000)`, "from hub import port\nimport math, motor, runloop\n\n"), check: ends(-8) },
  ],
  readouts: (w, m) => {
    const { r, cos, yoke } = now(w, m);
    return [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Yoke from the middle", v: mm(yoke), c: "out" }, { k: `${r0(r)} mm × cos(angle)`, v: mm(r * cos), c: "ink" }];
  },
  anatomy: [
    MOTOR,
    { tag: "crank", name: "Crank", job: "Turns with the motor. Its pin is 1 hole, 8 mm, from the axle." },
    { tag: "block", name: "Block", job: "A Beam 3 that turns on the crank pin and slides up and down in the slot. It presses on the slot with a flat side, which wears less than a bare round pin." },
    { tag: "yoke", name: "Yoke", job: "Two upright Beam 7s with a slot one hole wide between them, and an arm to the right. All of it moves as one piece.", whole: true },
    { tag: "railHigh", name: "Channel", job: "The H-frame behind the arm, a Beam 5 above and one below, and two Beam 3s in front. The arm can only go left and right." },
    FRAME(),
  ],
  trace: [{ tag: "block", hole: [1, 0, 0.6] }, { tag: "arm", hole: [10, 0, 0.6] }],
  // Sources, looked up in December 2026: valves, US patents 8087316 and 11661848 and Emerson's pages on scotch yoke actuators; steam pumps, US patent 235905 (1880,
  // "the old sliding box commonly used in the Scotch yoke") and craftsmanshipmuseum.com; test tables, US patent 3180137 (pipe joints) and NSF par.nsf.gov/biblio/10410706
  // (model building); tides, NOAA tidesandcurrents.noaa.gov/predma2.html (37 constituents, 1910) and predmach.html ("cranks and sliding frames", "summation chains"),
  // and Wikipedia, "Tide-Predicting Machine No. 2" (peg in a slotted shaft, chain over and under pulleys).
  uses: {
    examples: [["Pipeline valves", "Used backwards: a piston pushes the block along, and the block turns the slotted yoke a quarter turn to open or close the valve."], ["Steam pumps", "In some pumps of the 19th century the yoke sat between the steam piston and the water piston. A crank pin in its slot kept a flywheel turning."], ["Test tables", "A motor and a yoke move a table smoothly to and fro, to see how a model building sways on it, or how long a bending pipe joint lasts."]],
    history: "A machine that predicted the tides for the United States, finished in 1910, had a pin in a slot for each of 37 rhythms of the tide. A chain running over pulleys added up their movements.",
  },
  build: () => {
    const b = new Build().frame(X0, 15, 7)
      .step("Channel", "Pin the grey H-frame to the front of the long beam, on its side, with one pin in the 9th hole from the left and one in the 13th. Lay one Beam 5 along its top edge and one along its bottom edge, and stand two Beam 3s across them. Four long pins go through all three layers. The channel left in the middle is one hole high.")
      .add("hframe", [(FIRST + LAST) / 2, Y0, 1], { rot: [0, 0, Q] }).pin([FIRST, Y0, 0.5]).pin([LAST, Y0, 0.5]).keepers([FIRST, LAST], Y0, 2, 5, C.yellow)
      .step("Crank", "Push the axle through the third hole from the left into the motor. The Beam 2 locks onto it by its cross hole. Turn it until its round hole points at the channel: that is 0°.")
      .driveAxle(X0, 1).add("beam2", [X0, Y0, 1], {}, "crank")
      .step("Yoke", "Build this flat on the table. Lay the two Beam 7s side by side, one hole apart. Lay the L-beam on them with its long leg along the left one and its short leg across the top: two pins in the left beam, one in the right. Pin a Beam 3 across the bottom. Now the two can't fold or come closer. Pin the T-beam to the middle of the right one with three pins, and the Beam 11 behind its stem with two.")
      .beam(7, [SLOT - 1, Y0 - 3, 2], [0, 0, Q], C.azure, "left").beam(7, [SLOT + 1, Y0 - 3, 2], [0, 0, Q], C.azure, "yoke");
    // the L-beam's short leg crosses the slot at the top, its long one lies on the left beam: that corner is stiff, so a plain Beam 3 closes the bottom
    b.add("lbeam", [SLOT - 1, Y0 + 3, 3], { rot: [Math.PI, 0, 0], args: { a: 3, b: 5, color: C.azure } }, "yokeTop").beam(3, [SLOT - 1, Y0 - 3, 3], [0, 0, 0], C.yellow, "yokeLow");
    for (const [x, y] of [[-1, 3], [-1, -1], [1, 3], [-1, -3], [1, -3]]) b.pin([SLOT + x, Y0 + y, 2.5]);
    b.add("tbeam", [SLOT + 1, Y0, 3], { args: { color: C.yellow } }, "yokeTee");
    for (const y of [-1, 0, 1]) b.pin([SLOT + 1, Y0 + y, 2.5]);
    b.beam(11, [SLOT + 2, Y0, 2], [0, 0, 0], C.magenta, "arm").pin([SLOT + 2, Y0, 2.5]).pin([SLOT + 3, Y0, 2.5]);
    return b
      .step("Block", "Slide the yoke's arm into the channel from the left until the slot is in front of the crank's round hole. Push the smooth pin through the middle hole of the Beam 3, put the beam upright in the slot and press the pin into the crank. Turn the crank by hand: the block goes up and down, the yoke left and right.")
      .beam(3, [SLOT, Y0 - 1, 2], [0, 0, Q], C.white, "block").pin([SLOT, Y0, 1.5])
      .done("scotch", "Scotch yoke", { pos: [3, 14, 29], target: [6.8, 6.3, 0.5] });
  },
};
export default mechanism;
