import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, Y0, type Model } from "../build";
import { handA, MOTOR, motor, pointOf, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

const X = 6; // the motor's hole, and the middle of the doorway
const PER_TURN = 76.8; // mm the opening grows in a turn: each rack moves 12 teeth of 3.2 mm
/** The space between the two doors, in mm: from the edge of one frame to the edge of the other. */
const gap = (w: World, m: Model) => (pointOf(w, m, "right", [0, 2.5, 0])[0] - pointOf(w, m, "left", [0, -2.5, 0])[0]) * 8;
const ends = (mm: number) => (w: World, m: Model) => { const g = gap(w, m); return Math.abs(g - mm) > 1 ? `the opening is ${r1(g)} mm, not ${mm}` : undefined; };

const mechanism: Mechanism = {
  id: "twinrack", name: "Two racks, one gear", cat: "Lift & slide",
  oneLiner: "One gear between two racks slides two doors apart, both by the same distance.",
  how: ["At any moment the top of a turning gear moves one way and the bottom moves the other way.", "So the rack above it goes right while the rack below it goes left.", "The same teeth push both, so both move the same distance, and the middle of the opening stays where it is."],
  formula: "opening = 2 racks × turns × 12 teeth × 3.2 mm = 76.8 mm a turn",
  tryThis: "Turn the motor to 225°. Each door has moved 24 mm, and the opening is 48 mm. Now go on to 450°: twice the angle, so 48 mm and 96 mm.",
  note: "The teeth end at a raised block at each end of a rack. With the doors fully open at 450° the gear is about 4 mm from the blocks, and with the doors closed the frames touch, so stay between 0° and 450°. Every program here starts with the doors closed. On a real model, close them yourself before you start one.",
  combines: ["rack", "linkgrip"],
  hand: handA(0, 450),
  programs: [
    { title: "Open and close", desc: "One and a quarter turns open the doors to 96 mm. Two seconds later they close again.", code: run(`await motor.run_for_degrees(port.A, 450, 400)\nawait runloop.sleep_ms(2000)\nawait motor.run_for_degrees(port.A, -450, 250)`), check: ends(0) },
    { title: "One whole turn", desc: "Each door moves 38.4 mm, as a rack always does with this gear. The opening is twice that, 76.8 mm.", code: run(`await motor.run_for_degrees(port.A, 360, 200)`), check: ends(76.8) },
    { title: "An opening to order", desc: "Works out the angle for an opening of 60 mm and goes there. Change the first line, up to 96, and run it again with the doors closed.", code: run(`mm = 60\ndegrees = round(mm / ${PER_TURN} * 360)\nprint(mm, "mm needs", degrees, "degrees")\nawait motor.run_for_degrees(port.A, degrees, 300)`), check: ends(60) },
  ],
  readouts: (w, m) => [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" },
    { k: "Left door", v: `${r1(Math.abs(slideOf(w, m, "left")))} mm left`, c: "ink" },
    { k: "Right door", v: `${r1(Math.abs(slideOf(w, m, "right")))} mm right`, c: "ink" },
    { k: "Opening", v: `${r1(gap(w, m))} mm`, c: "out" },
  ],
  anatomy: [
    MOTOR,
    { tag: "in", name: "Pinion", job: "The 12-tooth gear on the motor's axle. Both racks are in its teeth, one above and one below.", whole: true },
    { tag: "upper", name: "Upper rack, right door", job: "The rack is locked to a 15-hole beam that slides between two rails. An upright at its right end carries the right door.", whole: true },
    { tag: "lower", name: "Lower rack, left door", job: "The same parts, turned round: this one carries the left door and always goes the other way.", whole: true },
    { tag: "frame", name: "Frame and tracks", job: "Three rails make two tracks. The L-beams behind and the two short beams in front keep the sliders in them.", whole: true },
  ],
  uses: {
    examples: [
      ["Train doors", "Some trains have two racks above the doorway with one gear between them. One motor opens both halves of the door together."],
      ["Valves in pipes", "It also works backwards: air pushes two pistons with racks on them, one on each side of a gear, and the gear turns the valve by a quarter turn."],
      ["Robot grippers", "In some grippers a gear between two racks ties the jaws together. They close by the same amount, so what they grip ends up in the middle."],
    ],
    history: "In 1904 Charles and Frank Howard of Hartford, Connecticut, patented a pair of sliding doors joined by two racks and one pinion, so that each door always moves the same distance from the middle of the doorway.",
  },
  build: () => {
    const b = new Build().frame(X, 13, 7);
    b.step("Three rails", "Put a long beam two holes above the first one and another two holes below it. Stand an L-beam behind them at the second hole from each end, its short leg along the lowest beam and pointing inwards: two pins into the lowest beam, one into each of the others. The two gaps are the tracks, each one hole high.")
      .beam(13, [0, Y0 + 2, 0]).beam(13, [0, Y0 - 2, 0]);
    for (const s of [-1, 1]) {
      const x = X + 5 * s;
      b.add("lbeam", [x, Y0 - 2, -1], { rot: s < 0 ? [0, 0, 0] : [0, Math.PI, 0], args: { a: 3, b: 5, color: C.darkGrey } });
      for (const p of [[x, -2], [x - s, -2], [x, 0], [x, 2]]) b.pin([p[0], Y0 + p[1], -0.5]);
    }
    b.step("Two racks on sliders", "Make the same slider twice. Join a rack to a 15-hole beam with two axle pins, in the beam's 1st and 11th holes. Lay the stem of a T-beam along the other end, its crossbar over the 13th hole: a long pin from the front there, left sticking out one hole, and a black pin in the last hole. The upper slider goes in with its teeth down and its T on the right, the lower one with its teeth up and its T on the left. Lay both in the gaps, each beam sticking out one and a half holes past the rails at its rack end, and hold them there.");
    for (const s of [1, -1]) { // s = 1: the upper rack, which carries the right door
      const y = Y0 + s, mid = X - 2.5 * s, x = X + 4.5 * s;
      b.beam(15, [s > 0 ? mid - 5 : mid - 9, y, 0], [0, 0, 0], C.black, s > 0 ? "upper" : "lower")
        .add("rack", [mid, y, 1], { rot: [0, 0, s * Q], args: { n: 13 } }, s > 0 ? "upperRack" : "lowerRack")
        .add("axlePin", [mid - 5, y, 0.5]).add("axlePin", [mid + 5, y, 0.5])
        .add("tbeam", [x, y, 1], s > 0 ? {} : { rot: [0, Math.PI, 0] }, s > 0 ? "rightT" : "leftT").pin([x + 2 * s, y, 0.5]).longPin([x, y, 1]);
    }
    b.step("Pinion", "Push the axle through the middle rail into the motor and slide the gear onto it, in between the racks. Nudge both racks until the teeth slip into each other. Both beams should still stick out the same one and a half holes. If one doesn't, pull the gear off, move that rack one tooth and try again. Then push one slider slowly along: the gear turns and the other slider goes the other way.").driveAxle(X, 1).gear(12, [X, Y0, 1], "in");
    b.step("Keepers", "Stand a five-hole beam in front of the racks on each side of the gear, at the 5th and 9th holes of the rails. Each is held by two long pins, with a one-hole spacer above the racks and one below. Now the racks can only go left and right.");
    for (const x of [X - 2, X + 2]) {
      for (const s of [-1, 1]) b.beam(1, [x, Y0 + 2 * s, 1]).longPin([x, Y0 + 2 * s, 1]);
      b.beam(5, [x, Y0 - 2, 2], [0, 0, Q]);
    }
    b.step("Doors", "Stand a seven-hole beam on each T-beam: its lowest hole on the long pin, a black pin through the hole above. Pin a frame in front of it as the door, its bottom corner on the 5th hole of the left beam and on the 3rd of the right one, so that both doors are level. The two frames should meet in the middle. If they leave a gap, a rack is a tooth out: ease the gear forward out of the teeth, close the doors and slide it back.");
    for (const s of [-1, 1]) { // each upright starts on its own slider, so the right one stays clear of the lower rack
      const x = X + 4.5 * s, y = Y0 + s;
      b.beam(7, [x, y, 2], [0, 0, Q], C.azure, s < 0 ? "leftPost" : "rightPost").pin([x, y + 1, 1.5])
        .add("frame", [X + 2.5 * s, Y0 + 6, 3], { rot: [0, 0, Q], args: { l: 7, w: 5 } }, s < 0 ? "left" : "right")
        .pin([x, Y0 + 3, 2.5]).pin([x, Y0 + 5, 2.5]);
    }
    return b.done("twinrack", "Two racks, one gear", { pos: [15, 14, 38], target: [6, 8.7, 0.5] });
  },
};
export default mechanism;
