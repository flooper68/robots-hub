import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, turn, view, Y0, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, motor, pointOf, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";

const RACK_MM = 12 * 3.2; // a 12-tooth gear moves a rack 38.4 mm per turn

/** Straight-line motion and lifting. */
export const LIFT: Mechanism[] = [
  {
    id: "rack", name: "Rack and pinion", cat: "Lift & slide",
    oneLiner: "Turns rotation into a straight line.",
    how: ["A turning gear (the pinion) pushes a straight toothed bar (the rack).", "Each tooth that passes moves the rack 3.2 mm.", "When the teeth run out, the motor stalls."],
    formula: "travel = turns × 12 teeth × 3.2 mm = 38.4 mm a turn",
    tryThis: "Ask for 900°. How far does it really get before it stalls?",
    inForklift: { title: "The lift", note: "Steps 13–15 · Gear and rack", href: "#/play/15" },
    combines: ["guide", "slowrack"],
    hand: handA(-600, 600),
    programs: [
      { title: "Out and back", desc: "30 mm one way and back.", code: run(`mm = 30\ndegrees = round(mm / ${RACK_MM} * 360)\nawait motor.run_for_degrees(port.A, degrees, 300)\nawait runloop.sleep_ms(300)\nawait motor.run_for_degrees(port.A, -degrees, 300)`) },
      { title: "Find the end", desc: "Ask for too much: the teeth run out and the motor stalls.", code: run(`await motor.run_for_degrees(port.A, 900, 300)\nprint("asked for 900 degrees, got", motor.relative_position(port.A))`) },
    ],
    readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Rack", v: `${r0(slideOf(w, m, "slider"))} mm`, c: "out" }, { k: "Per turn", v: "38.4 mm", c: "ink" }],
    anatomy: [MOTOR, { tag: "in", name: "Pinion", job: "12 teeth on the motor's axle.", whole: true }, { tag: "slider", name: "Slider and rack", job: "The rack is locked to a beam that slides along the frame.", whole: true }, FRAME()],
    build: () => new Build().frame(7)
      .driveAxle(7, 1).gear(12, [7, Y0, 1], "in")
      .beam(15, [0, Y0 - 1, 0], [0, 0, 0], C.black, "slider")
      .add("rack", [7, Y0 - 1, 1], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
      .axle(2, [2, Y0 - 1, 0.5]).axle(2, [12, Y0 - 1, 0.5])
      .done("rack", "Rack and pinion", view(7, 7, 32)),
  },
  {
    id: "guide", name: "Linear guide", cat: "Lift & slide",
    oneLiner: "Two beams side by side can slide, but not come apart.",
    how: ["The slider lies against the mast; the rack's two axles hold them together.", "So the only way it can move is straight up and down.", "This is how the forklift's carriage rides its masts."],
    formula: "only the push along the guide moves it",
    tryThis: "Lift it to the top. Does it tilt at all?",
    inForklift: { title: "Masts + carriage", note: "Steps 10–15", href: "#/play/11" },
    combines: ["rack"],
    hand: handA(-600, 0),
    programs: [{ title: "Up and down", desc: "Lift 40 mm and lower again.", code: run(`d = round(40 / ${RACK_MM} * 360)\nawait motor.run_for_degrees(port.A, -d, 200)\nawait runloop.sleep_ms(400)\nawait motor.run_for_degrees(port.A, d, 200)`) }],
    readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Height", v: `${r0(Math.abs(slideOf(w, m, "slider")))} mm`, c: "out" }, { k: "Sideways", v: "0 mm", c: "ink" }],
    anatomy: [MOTOR, { tag: "slider", name: "Slider", job: "Lies against the mast; can only move along it.", whole: true }, { tag: "in", name: "Pinion", job: "Pushes the rack.", whole: true }, FRAME("The mast: a standing beam. The motor is pinned to its back.")],
    build: () => {
      const b = new Build();
      b.beam(15, [0, 0.5, 0], [0, 0, Q], C.black, "frame"); // the mast
      b.add("motorL", [0, 8.5, -1.5], { args: { port: "A" } }, "motor");
      for (const y of [6.5, 10.5]) b.pin([0, y, -1]);
      b.axle(4, [0, 8.5, 0]).gear(12, [0, 8.5, 1], "in");
      b.beam(15, [1, 1.5, 0], [0, 0, Q], C.azure, "slider"); // slides against the mast
      b.add("rack", [1, 8.5, 1], { args: { n: 13 } }, "rack");
      b.axle(2, [1, 3.5, 0.5]).axle(2, [1, 13.5, 0.5]);
      return b.done("guide", "Linear guide", { pos: [12, 14, 22], target: [0.5, 8, 0] });
    },
  },
  {
    id: "slowrack", name: "Geared-down rack", cat: "Lift & slide",
    oneLiner: "A gearbox before the pinion: slower, stronger, more precise.",
    how: ["12 → 36 slows the motor three times.", "A second pinion on the 36's axle pushes the rack.", "Each motor degree now moves the rack a third as far."],
    formula: "travel = motor turns ÷ 3 × 38.4 mm",
    tryThis: "Move the rack 10 mm. How many motor degrees did it take?",
    combines: ["rack", "gear"],
    hand: handA(-640, 640),
    programs: [{ title: "Precise 10 mm", desc: "Exactly 10 mm, then back.", code: run(`d = round(10 / ${RACK_MM} * 360 * 3)\nprint("10 mm needs", d, "motor degrees")\nawait motor.run_for_degrees(port.A, d, 300)\nawait runloop.sleep_ms(400)\nawait motor.run_for_degrees(port.A, -d, 300)`) }],
    readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Rack", v: `${r1(slideOf(w, m, "slider"))} mm`, c: "out" }, { k: "Per motor turn", v: `${r1(RACK_MM / 3)} mm`, c: "ink" }],
    anatomy: [MOTOR, { tag: "in", name: "First 12", job: "On the motor.", whole: true }, { tag: "mid", name: "36 + pinion", job: "Slows down, then pushes the rack.", whole: true }, { tag: "slider", name: "Slider and rack", job: "Slides along the frame.", whole: true }, FRAME()],
    build: () => new Build().frame(2, 11)
      .driveAxle(2, 1).gear(12, [2, Y0, 1], "in")
      .freeAxle(5, Y0, 2).gear(36, [5, Y0, 1], "mid").gear(12, [5, Y0, 2])
      .beam(15, [-2, Y0 - 1, 0], [0, 0, 0], C.black, "slider")
      .add("rack", [5, Y0 - 1, 2], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
      .axle(3, [0, Y0 - 1, 1]).axle(3, [10, Y0 - 1, 1])
      .done("slowrack", "Geared-down rack", view(5, 7, 30)),
  },
  {
    id: "scissor", name: "Scissor lift", cat: "Lift & slide",
    oneLiner: "Crossed beams: a small push makes a big rise.",
    how: ["Each X is two beams pinned at their middles.", "Stack two X's and every bit of opening is doubled.", "The flatter it starts, the faster it rises."],
    formula: "height = stages × beam × sin(angle)",
    tryThis: "Open it 20° by hand. How much higher is the top?",
    combines: ["parallel", "rack"],
    hand: handA(-25, 22, "Motor A (bottom arm)"),
    programs: [{ title: "Raise and lower", desc: "Open the scissor and close it again.", code: run(`await motor.run_for_degrees(port.A, -20, 30)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 20, 30)`) }],
    readouts: (w, m) => { const top = pointOf(w, m, "a2", [10, 0, 0]); return [{ k: "Arm angle", v: `${r0(36.87 - motor(w))}°`, c: "in" }, { k: "Top height", v: `${r1((top[1] - Y0) * 8)} mm`, c: "out" }, { k: "Stages", v: "2", c: "ink" }]; },
    anatomy: [MOTOR, { tag: "a1", name: "Driven arm", job: "Turned by the motor at its bottom end.", whole: true }, { tag: "b1", name: "Cross arm", job: "Pinned to the driven arm at the middle; its foot slides.", whole: true }, { tag: "slider", name: "Sliding foot", job: "Lets the bottom open and close.", whole: true }, { tag: "a2", name: "Second stage", job: "Doubles the rise.", whole: true }, FRAME()],
    build: () => {
      // 6-8-10 triangles: Beam 11s from hole to hole sit exactly on the grid, crossing at their middle holes
      const b = new Build().frame(2, 15).driveAxle(2, 2);
      b.bar(11, [2, Y0], [10, Y0 + 6], 1, C.azure, "a1");
      b.add("beam2", [2, Y0, 2], { rot: turn(Math.atan2(6, 8)) }).pin([2.8, Y0 + 0.6, 1.5]); // locks the arm to the motor's axle
      b.bar(11, [10, Y0], [2, Y0 + 6], 2, C.magenta, "b1");
      b.join([6, Y0 + 3], 1, 2);
      b.beam(7, [8, Y0, 1], [0, 0, 0], C.black, "slider").join([10, Y0], 1, 2);
      b.bar(11, [2, Y0 + 6], [10, Y0 + 12], 1, C.azure, "a2").join([2, Y0 + 6], 1, 2);
      b.bar(11, [10, Y0 + 6], [2, Y0 + 12], 2, C.magenta, "b2").join([10, Y0 + 6], 1, 2);
      b.join([6, Y0 + 9], 1, 2);
      return b.done("scissor", "Scissor lift", view(7, 13, 36));
    },
  },
  {
    id: "parallel", name: "Parallelogram arm", cat: "Lift & slide",
    oneLiner: "The arm swings up and the end stays level.",
    how: ["Two arms of the same length, pivoted one above the other.", "Their ends are joined by an upright piece.", "Opposite sides of a parallelogram stay parallel, so it never tilts."],
    formula: "end angle = 0, whatever the arm angle",
    tryThis: "Swing the arm right up. Does the yellow tray tip?",
    combines: ["scissor", "gripper"],
    hand: handA(-60, 60, "Motor A (lower arm)"),
    programs: [{ title: "Lift the tray", desc: "Up 60°, wait, down.", code: run(`await motor.run_for_degrees(port.A, -60, 60)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 60, 60)`) }],
    readouts: (w, m) => {
      const a = pointOf(w, m, "tray", [0, 0, 0]), b = pointOf(w, m, "tray", [0, 1, 0]);
      const tilt = deg(Math.atan2(b[0] - a[0], b[1] - a[1]));
      return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Tray tilt", v: `${r0(Math.abs(tilt) < 0.5 ? 0 : tilt)}°`, c: "out" }, { k: "Tray height", v: `${r0((a[1] - Y0) * 8)} mm`, c: "ink" }];
    },
    anatomy: [MOTOR, { tag: "lower", name: "Lower arm", job: "Turned by the motor.", whole: true }, { tag: "upper", name: "Upper arm", job: "Same length, pivoted two holes higher: it keeps the tray level.", whole: true }, { tag: "tray", name: "Tray", job: "Joins the arm ends. Always upright.", whole: true }, FRAME()],
    build: () => {
      const b = new Build().frame(3, 11).board(11, [2], [7, 10]).driveAxle(3, 2);
      b.bar(9, [3, Y0], [11, Y0], 1, C.azure, "lower");
      b.add("beam2", [3, Y0, 2]).pin([4, Y0, 1.5]); // locks the lower arm to the motor
      b.bar(9, [3, Y0 + 2], [11, Y0 + 2], 1, C.azure, "upper").join([3, Y0 + 2], 0, 1);
      b.add("lbeam", [11, Y0, 2], { args: { a: 2, b: 4, color: C.yellow } }, "tray");
      b.join([11, Y0], 1, 2).join([11, Y0 + 2], 1, 2);
      return b.done("parallel", "Parallelogram arm", view(7, 9, 30));
    },
  },
  {
    id: "toggle", name: "Toggle clamp", cat: "Lift & slide",
    oneLiner: "Near the straight-line point, a small push makes a huge force.",
    how: ["A crank pushes a link, the link pushes a slider.", "As crank and link line up, the slider hardly moves per degree.", "Little movement per degree means lots of force: that's the clamp."],
    formula: "force gain = crank radius ÷ (slider movement per radian)",
    tryThis: "Watch 'Force ×' as the crank comes round to line up with the link.",
    combines: ["crank"],
    hand: handA(-40, 100, "Motor A (handle)"),
    programs: [{ title: "Clamp", desc: "Close slowly onto the straight-line point.", code: run(`await motor.run_for_degrees(port.A, 85, 30)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -85, 60)`) }],
    readouts: (w, m) => {
      const th = ((90 - motor(w)) * Math.PI) / 180, r = 2, L = 5, h = 1;
      const s = h - r * Math.sin(th), dx = -r * Math.sin(th) + (r * Math.cos(th) * s) / Math.sqrt(Math.max(1e-6, L * L - s * s));
      return [{ k: "Handle", v: `${r0(90 - motor(w))}°`, c: "in" }, { k: "Slider", v: `${r1(slideOf(w, m, "slider"))} mm`, c: "ink" }, { k: "Force ×", v: Math.abs(dx) < r / 99 ? "99+" : r1(r / Math.abs(dx)), c: "out" }];
    },
    anatomy: [MOTOR, { tag: "crank", name: "Handle", job: "Turned by the motor.", whole: true }, { tag: "link", name: "Link", job: "Pushes the slider.", whole: true }, { tag: "slider", name: "Clamp jaw", job: "Slides along the frame.", whole: true }, FRAME()],
    build: () => {
      // crank: a Beam 2 in layer 2 with its 3-hole arm behind it in layer 1; link in layer 2; slider on the frame
      const b = new Build().frame(3).driveAxle(3, 2);
      const P = b.crank(3, 2, Math.PI / 2, 2, "crank", Y0, C.azure, true);
      const S: XY = [P[0] + Math.sqrt(25 - 1), Y0 + 1];
      b.bar("link", P, S, 2, C.black, "link").join(P, 1, 2);
      b.beam(7, [S[0] - 2, Y0 + 1, 0], [0, 0, 0], C.azure, "slider").join(S, 0, 2);
      return b.done("toggle", "Toggle clamp", view(7, 8.5, 28));
    },
  },
];

const mechanism: Mechanism = {
  id: "rack", name: "Rack and pinion", cat: "Lift & slide",
  oneLiner: "Turns rotation into a straight line.",
  how: ["A turning gear (the pinion) pushes a straight toothed bar (the rack).", "Each tooth that passes moves the rack 3.2 mm.", "When the teeth run out, the motor stalls."],
  formula: "travel = turns × 12 teeth × 3.2 mm = 38.4 mm a turn",
  tryThis: "Ask for 900°. How far does it really get before it stalls?",
  inForklift: { title: "The lift", note: "Steps 13–15 · Gear and rack", href: "#/play/15" },
  combines: ["guide", "slowrack"],
  hand: handA(-600, 600),
  programs: [
    { title: "Out and back", desc: "30 mm one way and back.", code: run(`mm = 30\ndegrees = round(mm / ${RACK_MM} * 360)\nawait motor.run_for_degrees(port.A, degrees, 300)\nawait runloop.sleep_ms(300)\nawait motor.run_for_degrees(port.A, -degrees, 300)`) },
    { title: "Find the end", desc: "Ask for too much: the teeth run out and the motor stalls.", code: run(`await motor.run_for_degrees(port.A, 900, 300)\nprint("asked for 900 degrees, got", motor.relative_position(port.A))`) },
  ],
  readouts: (w, m) => [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Rack", v: `${r0(slideOf(w, m, "slider"))} mm`, c: "out" }, { k: "Per turn", v: "38.4 mm", c: "ink" }],
  anatomy: [MOTOR, { tag: "in", name: "Pinion", job: "12 teeth on the motor's axle.", whole: true }, { tag: "slider", name: "Slider and rack", job: "The rack is locked to a beam that slides along the frame.", whole: true }, FRAME()],
  uses: {
    examples: [["Car steering", "Turning the steering wheel turns a pinion, which pushes a rack left or right to steer the front wheels."], ["Mountain railways", "Cog railways climb slopes too steep for normal trains by gripping a toothed rack between the rails."], ["Sliding gates and camera lenses", "A small motor or knob turns a pinion along a straight rack."]],
    history: "The Pilatus Railway in Switzerland, opened in 1889, is still the steepest rack railway in the world: up to 48% slope.",
  },
  build: () => new Build().frame(7)
    .driveAxle(7, 1).gear(12, [7, Y0, 1], "in")
    .beam(15, [0, Y0 - 1, 0], [0, 0, 0], C.black, "slider")
    .add("rack", [7, Y0 - 1, 1], { rot: [0, 0, -Q], args: { n: 13 } }, "rack")
    .axle(2, [2, Y0 - 1, 0.5]).axle(2, [12, Y0 - 1, 0.5])
    .done("rack", "Rack and pinion", view(7, 7, 32)),
};
export default mechanism;
