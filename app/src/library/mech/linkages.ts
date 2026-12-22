import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, turn, view, Y0, type XY } from "../models";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, pointOf, r0, r1, run, slideOf, turnBy, turnOf, type Mechanism } from "./kit";

const sub = (a: XY, b: XY): XY => [a[0] - b[0], a[1] - b[1]];
const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]];
const scale = (a: XY, k: number): XY => [a[0] * k, a[1] * k];
const swing = (deg: number, speed = 60) => ({ title: "Swing", desc: `Back and forth ${deg}° each way.`, code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${-2 * deg}, ${speed})\n    await motor.run_for_degrees(port.A, ${deg}, ${speed})`) });

/** Linkages: bars and pins that turn one motion into another. */
export const LINKAGES: Mechanism[] = [
  {
    id: "crank", name: "Crank and slider", cat: "Linkages",
    oneLiner: "Round and round becomes back and forth.",
    how: ["A pin on the turning crank pulls a link.", "The link's far end can only slide along the frame.", "Each turn: out and back once. The stroke is twice the crank."],
    formula: "stroke = 2 × crank = 2 holes = 16 mm",
    tryThis: "Watch the slider stop for an instant at each end of its stroke.",
    combines: ["fourbar", "toggle"],
    hand: handA(),
    programs: [keepTurning(4000, 360), { title: "One stroke", desc: "From one end to the other: half a turn.", code: run(`await motor.run_for_degrees(port.A, 90, 90)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, 180, 90)`) }],
    readouts: (w, m) => [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Slider", v: `${r1(slideOf(w, m, "slider"))} mm`, c: "out" }, { k: "Stroke", v: "16 mm", c: "ink" }],
    anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "Turns with the motor.", whole: true }, { tag: "rod", name: "Link", job: "Joins the crank pin to the slider.", whole: true }, { tag: "slider", name: "Slider", job: "Lies on the frame and can only slide along it.", whole: true }, FRAME()],
    build: () => new Build().frame(3)
      .driveAxle(3, 1).add("beam2", [3, Y0, 1], { rot: turn(Math.PI / 2) }, "crank")
      .pin([3, Y0 + 1, 1.5]).add("link", [3, Y0 + 1, 2], {}, "rod")
      .beam(7, [8, Y0 + 1, 0], [0, 0, 0], C.azure, "slider").longPin([8, Y0 + 1, 1])
      .done("crank", "Crank and slider", view(7, 7.5, 30)),
  },
  {
    id: "fourbar", name: "Four-bar linkage", cat: "Linkages",
    oneLiner: "A turning crank makes a rocker swing.",
    how: ["Four bars in a loop: frame 5, crank 1, link 5, rocker 3.", "The shortest bar can go all the way round; the rocker only swings.", "Like a windscreen wiper."],
    formula: "crank goes round when shortest + longest ≤ the other two",
    tryThis: "How far does the rocker swing for one crank turn?",
    combines: ["crank", "drocker", "dcrank"],
    hand: handA(),
    programs: [turnBy(1080, 300, "Wave", "Three crank turns: three swings."), { title: "Slow motion", desc: "A quarter turn at a time.", code: run(`for q in range(4):\n    await motor.run_for_degrees(port.A, 90, 60)\n    await runloop.sleep_ms(400)`) }],
    readouts: (w, m) => [{ k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Rocker", v: `${r0(turnOf(w, m, "rocker"))}°`, c: "out" }, { k: "Bars", v: "1-5-3-5", c: "ink" }],
    anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "1 hole: goes all the way round.", whole: true }, { tag: "link", name: "Link", job: "5 holes.", whole: true }, { tag: "rocker", name: "Rocker", job: "3 holes to the link: swings back and forth.", whole: true }, FRAME()],
    trace: [{ tag: "link", hole: [2.5, 0, 0.6] }],
    build: () => new Build().frame(3, 9)
      .driveAxle(3, 1).add("beam2", [3, Y0, 1], {}, "crank").pin([4, Y0, 1.5])
      .add("link", [4, Y0, 2], { rot: turn(Math.atan2(3, 4)) }, "link")
      .beam(5, [8, Y0, 1], turn(Math.PI / 2), C.magenta, "rocker").pin([8, Y0, 0.5]).pin([8, Y0 + 3, 1.5])
      .done("fourbar", "Four-bar linkage", view(5.5, 8, 27)),
  },
  {
    id: "drocker", name: "Double rocker", cat: "Linkages",
    oneLiner: "When no bar is short enough, neither side can go round.",
    how: ["Bars 4, 10, 4 on a frame of 8: shortest + longest is more than the other two.", "So both side bars can only swing; push too far and it locks."],
    formula: "4 + 10 > 4 + 8 → both rock",
    tryThis: "Swing the motor arm as far as it goes. Where does it stop?",
    combines: ["fourbar"],
    hand: handA(-35, 35, "Motor A (left rocker)"),
    programs: [swing(30)],
    readouts: (w, m) => [{ k: "Left rocker", v: `${r0(motor(w))}°`, c: "in" }, { k: "Right rocker", v: `${r0(turnOf(w, m, "right"))}°`, c: "out" }, { k: "Bars", v: "4-10-4-8", c: "ink" }],
    anatomy: [MOTOR, { tag: "left", name: "Left rocker", job: "4 holes, turned by the motor.", whole: true }, { tag: "link", name: "Link", job: "10 holes.", whole: true }, { tag: "right", name: "Right rocker", job: "4 holes: follows.", whole: true }, FRAME()],
    build: () => {
      const b = new Build().frame(3, 15).driveAxle(3, 2);
      const A = b.crank(3, 4, Math.PI / 2, 1, "left");
      const O2: XY = [11, Y0];
      const B = meet(A, 10, O2, 4, -1);
      b.bar(5, O2, B, 1, C.magenta, "right").join(O2, 0, 1);
      b.bar(11, A, B, 3, C.black, "link").join(A, 2, 3).join(B, 1, 3);
      return b.done("drocker", "Double rocker", view(7, 11, 34));
    },
  },
  {
    id: "pcrank", name: "Parallel cranks", cat: "Linkages",
    oneLiner: "Two equal cranks joined by a rod turn together, like a steam engine's wheels.",
    how: ["Cranks the same length, rod the same length as the gap between them: a parallelogram.", "When everything lines up, a rod alone could let the second crank flip the wrong way.", "Here gears behind (20 → 28 → 20) keep the two cranks in step through that point."],
    formula: "both cranks: same angle, all the time",
    tryThis: "Is the second crank ever even 1° behind the first?",
    combines: ["parallel", "fourbar"],
    hand: handA(),
    programs: [keepTurning(4000, 300)],
    readouts: (w, m) => [{ k: "Crank 1", v: `${r0(mod360(motor(w)))}°`, c: "in" }, { k: "Crank 2", v: `${r0(mod360(-turnOf(w, m, "c2")))}°`, c: "out" }, { k: "Rod tilt", v: "0°", c: "ink" }],
    anatomy: [MOTOR, { tag: "c1", name: "Driving crank", job: "2 holes, on the motor.", whole: true }, { tag: "rod", name: "Coupling rod", job: "6 holes: as long as the gap between the cranks.", whole: true }, { tag: "c2", name: "Following crank", job: "2 holes, on a free axle.", whole: true }, { tag: "g28", name: "Idler gear", job: "28 teeth between two 20s: both cranks turn the same way, at the same speed.", whole: true }, FRAME()],
    build: () => {
      // gears in layer 1, cranks in 2–3, the rod in 4: the axles end inside the cranks, so the rod passes over them
      const b = new Build().frame(3, 13).driveAxle(3, 2).gear(20, [3, Y0, 1], "g20a");
      b.freeAxle(6, Y0, 1).gear(28, [6, Y0, 1], "g28");
      b.freeAxle(9, Y0, 2).gear(20, [9, Y0, 1], "g20b");
      const A = b.crank(3, 2, Math.PI / 2, 2, "c1");
      const B = b.crank(9, 2, Math.PI / 2, 2, "c2");
      b.bar(7, A, B, 4, C.black, "rod").join(A, 3, 4).join(B, 3, 4);
      return b.done("pcrank", "Parallel cranks", view(6, 8.5, 28));
    },
  },
  {
    id: "watt", name: "Watt's linkage", cat: "Linkages",
    oneLiner: "Two swinging arms make a point move in an (almost) straight line.",
    how: ["Two equal arms from opposite sides, joined by a short bar.", "Each arm's end swings on a circle, but the middle of the short bar goes nearly straight.", "James Watt used it on steam engines."],
    formula: "middle point: straight while the arms swing less than about 20°",
    tryThis: "Watch the drawn path of the middle hole.",
    combines: ["cheby", "peaucellier"],
    hand: handA(-25, 25, "Motor A (left arm)"),
    programs: [swing(20, 40)],
    readouts: (w, m) => { const p = pointOf(w, m, "coupler", [1, 0, 0]); return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Middle up/down", v: `${r1((p[1] - Y0 - 1) * 8)} mm`, c: "out" }, { k: "Sideways", v: `${r1((p[0] - 7) * 8)} mm`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "left", name: "Left arm", job: "4 holes, from the motor.", whole: true }, { tag: "right", name: "Right arm", job: "4 holes, from the frame's upper row.", whole: true }, { tag: "coupler", name: "Short bar", job: "Its middle hole traces the line.", whole: true }, FRAME()],
    trace: [{ tag: "coupler", hole: [1, 0, 0.6] }],
    build: () => {
      const b = new Build().frame(3, 15).board(15, [2], [8, 14]).driveAxle(3, 2);
      const A = b.crank(3, 4, 0, 1, "left");
      const O2: XY = [11, Y0 + 2], B: XY = [7, Y0 + 2];
      b.bar(5, O2, B, 1, C.magenta, "right").join(O2, 0, 1);
      b.bar(3, A, B, 3, C.yellow, "coupler").join(A, 2, 3).join(B, 1, 3);
      return b.done("watt", "Watt's linkage", view(7, 9, 28));
    },
  },
  {
    id: "cheby", name: "Chebyshev's straight line", cat: "Linkages",
    oneLiner: "Two long crossed arms make the middle of a short bar travel straight.",
    how: ["Arms of 10 crossing over, on pivots 8 apart; a bar of 4 joins their tops.", "The bar's middle hole stays on a level line for a long way."],
    formula: "frame 8 : arms 10 : bar 4 (2 : 2.5 : 1)",
    tryThis: "Swing it and watch the path. Where does it start to curve?",
    combines: ["watt", "peaucellier"],
    hand: handA(-36, 10, "Motor A (driven arm)"),
    programs: [{ title: "Draw the line", desc: "Sweep the whole straight part and back.", code: run(`await motor.run_for_degrees(port.A, 8, 30)\nawait motor.run_for_degrees(port.A, -42, 30)\nawait motor.run_for_degrees(port.A, 34, 30)`) }],
    readouts: (w, m) => { const p = pointOf(w, m, "bar", [2, 0, 0]); return [{ k: "Arm", v: `${r0(motor(w))}°`, c: "in" }, { k: "Height change", v: `${r1((p[1] - Y0 - 8) * 8)} mm`, c: "out" }, { k: "Along", v: `${r1((p[0] - 7) * 8)} mm`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "left", name: "Driven arm", job: "10 holes, from the motor.", whole: true }, { tag: "right", name: "Crossed arm", job: "10 holes, crossing the other.", whole: true }, { tag: "bar", name: "Top bar", job: "Its middle draws the line.", whole: true }, FRAME()],
    trace: [{ tag: "bar", hole: [2, 0, 0.6] }],
    build: () => {
      const b = new Build().frame(3, 13).driveAxle(3, 3);
      const B = b.crank(3, 10, Math.atan2(8, 6), 2, "left");
      const O2: XY = [11, Y0], A: XY = [5, Y0 + 8];
      b.bar(11, O2, A, 1, C.magenta, "right").join(O2, 0, 1);
      b.bar(5, A, B, 2, C.yellow, "bar").join(A, 1, 2).join(B, 2, 3);
      return b.done("cheby", "Chebyshev's straight line", view(7, 12, 36));
    },
  },
  {
    id: "peaucellier", name: "Peaucellier's linkage", cat: "Linkages",
    oneLiner: "The first machine that draws a perfectly straight line with only pins and bars.",
    how: ["A diamond of four equal bars, held by two long arms from a fixed pivot.", "The diamond 'turns inside out' the circle the crank draws.", "A circle through the pivot becomes a straight line."],
    formula: "OP × OQ = arm² − side² = 25 − 4 = 21",
    tryThis: "Swing the crank: does the drawn line bend at all?",
    combines: ["watt", "cheby"],
    hand: handA(-60, 60, "Motor A (crank)"),
    programs: [swing(55, 40)],
    readouts: (w, m) => { const q = pointOf(w, m, "aq", [2, 0, 0]); return [{ k: "Crank", v: `${r0(motor(w))}°`, c: "in" }, { k: "Q height", v: `${r1((q[1] - (Y0 + 3.25)) * 8)} mm`, c: "out" }, { k: "Q along", v: `${r1((q[0] - 4) * 8)} mm`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "2 holes, from a pivot 2 holes from O.", whole: true }, { tag: "oa", name: "Long arms", job: "Two thin links of 5 from the fixed pivot O.", whole: true }, { tag: "pa", name: "Diamond", job: "Four bars of 2: its far corner Q runs straight.", whole: true }, FRAME()],
    trace: [{ tag: "aq", hole: [2, 0, 0.6] }, { tag: "crankArm", hole: [2, 0, 0.6] }],
    build: () => {
      const b = new Build().frame(4, 11).board(11, [-2], [0, 10]).driveAxle(4, 2);
      const P = b.crank(4, 2, Math.PI / 2, 1, "crank");
      const O: XY = [4, Y0 - 2];
      const A = meet(O, 5, P, 2, -1), Bv = meet(O, 5, P, 2, 1);
      const Q = add(O, scale(sub(P, O), 21 / 16));
      b.bar(3, P, A, 3, C.yellow, "pa").bar(3, P, Bv, 4, C.yellow, "pb").join(P, 2, 4);
      b.bar(3, A, Q, 4, C.yellow, "aq").bar(3, Bv, Q, 5, C.yellow, "bq").join(Q, 4, 5);
      b.bar("link", O, A, 5, C.black, "oa").join(A, 3, 5);
      b.bar("link", O, Bv, 6, C.black, "ob").join(Bv, 4, 6);
      b.freeAxle(O[0], O[1], 6).bush([O[0], O[1], 1]);
      return b.done("peaucellier", "Peaucellier's linkage", view(4, 10, 30));
    },
  },
  {
    id: "pantograph", name: "Pantograph", cat: "Linkages",
    oneLiner: "Copies a drawing, twice as big.",
    how: ["A parallelogram of bars with one corner on a fixed pivot.", "The pivot, the tracer and the pen always stay in a line.", "The pen is twice as far from the pivot: everything it draws is 2× bigger."],
    formula: "pen path = 2 × tracer path",
    tryThis: "The crank moves the tracer round a small circle: measure the pen's circle.",
    combines: ["parallel"],
    hand: handA(),
    programs: [keepTurning(5000, 180)],
    readouts: (w, m) => { const t = pointOf(w, m, "at", [4, 0, 0]), p = pointOf(w, m, "cp", [8, 0, 0]); return [{ k: "Tracer moved", v: `${r1(Math.hypot(t[0] - 6, t[1] - Y0 - 1) * 8)} mm`, c: "in" }, { k: "Pen moved", v: `${r1(Math.hypot(p[0] - 10, p[1] - Y0 - 2) * 8)} mm`, c: "out" }, { k: "Scale", v: "× 2", c: "ink" }]; },
    anatomy: [MOTOR, { tag: "crank", name: "Crank", job: "Drives the tracer round a circle.", whole: true }, { tag: "oc", name: "Long arm", job: "From the fixed pivot.", whole: true }, { tag: "at", name: "Tracer bar", job: "Its end is the tracer.", whole: true }, { tag: "cp", name: "Pen bar", job: "Its end is the pen: twice as far out.", whole: true }, FRAME()],
    trace: [{ tag: "at", hole: [4, 0, 0.6] }, { tag: "cp", hole: [8, 0, 0.6] }],
    build: () => {
      // the crank in layer 1 (its axle ends there) and the bars in front, so they sweep over the axle
      const b = new Build().frame(6, 13).driveAxle(6, 1);
      const O: XY = [2, Y0], T: XY = [6, Y0 + 1];
      const A = meet(O, 4, T, 4, 1), Cc = sub(scale(A, 2), O), D = add(Cc, sub(T, A)), Pn = add(O, scale(sub(T, O), 2));
      b.add("beam2", [6, Y0, 1], { rot: turn(Math.PI / 2) }, "crank");
      b.bar(9, O, Cc, 1, C.black, "oc").join(O, 0, 1);
      b.bar(5, A, T, 2, C.azure, "at").join(A, 1, 2);
      b.bar(9, Cc, Pn, 2, C.magenta, "cp").join(Cc, 1, 2);
      b.bar(5, T, D, 3, C.azure, "td").join(D, 2, 3);
      b.join(T, 1, 3);
      return b.done("pantograph", "Pantograph", view(6, 11, 32));
    },
  },
  {
    id: "dcrank", name: "Double crank", cat: "Linkages",
    oneLiner: "When the frame bar is the shortest, both side bars go all the way round.",
    how: ["Frame 2, cranks 3 and 4, link 4: the frame is the shortest bar.", "Both cranks turn right round, but one speeds up and slows down against the other.", "To stop the bars hitting the pivots, the second crank hangs from a beam in front."],
    formula: "frame shortest, and shortest + longest ≤ the other two",
    tryThis: "Run it slowly. When is the second crank ahead of the first?",
    combines: ["fourbar", "drocker"],
    hand: handA(),
    programs: [keepTurning(5000, 180)],
    readouts: (w, m) => { const a = mod360(motor(w)), b = mod360(-turnOf(w, m, "c2")); return [{ k: "Crank 1", v: `${r0(a)}°`, c: "in" }, { k: "Crank 2", v: `${r0(b)}°`, c: "out" }, { k: "Ahead by", v: `${r0(((b - a + 540) % 360) - 180)}°`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "c1", name: "Driving crank", job: "3 holes, on the motor.", whole: true }, { tag: "link", name: "Link", job: "4 holes.", whole: true }, { tag: "c2", name: "Following crank", job: "4 holes, on a pin from the front beam.", whole: true }, { tag: "front", name: "Front beam", job: "Held to the frame by two long axles: the second crank's pivot.", whole: true }, FRAME()],
    build: () => {
      const b = new Build().frame(4, 15).driveAxle(4, 2);
      const A = b.crank(4, 3, Math.PI / 2, 1, "c1");
      const O2: XY = [6, Y0];
      // the front beam, two layers out past everything else, on axles through the frame's end holes
      b.beam(15, [0, Y0, 5], [0, 0, 0], C.black, "front");
      for (const x of [0, 14]) b.axle(7, [x, Y0, 2.5]);
      const B = meet(A, 4, O2, 4, 1);
      b.bar(5, O2, B, 4, C.magenta, "c2").join(O2, 4, 5);
      b.bar(5, A, B, 3, C.yellow, "link").join(A, 2, 3).join(B, 3, 4);
      return b.done("dcrank", "Double crank", view(6, 9, 30));
    },
  },
  {
    id: "ackermann", name: "Ackermann steering", cat: "Linkages",
    oneLiner: "In a bend the inside wheel has to turn more: a trapezoid of bars does it.",
    how: ["Seen from above: each front wheel turns on its own pivot.", "Short arms angled in toward the back are joined by one tie rod.", "Steer, and the inner arm swings further than the outer one."],
    formula: "1 ÷ tan(outer) − 1 ÷ tan(inner) = track ÷ wheelbase",
    tryThis: "Steer 20° one way: how far does the other wheel turn?",
    combines: ["drocker", "diff"],
    hand: handA(-22, 22, "Motor A (left wheel)"),
    programs: [{ title: "Left, right", desc: "Steer one way and the other.", code: run(`await motor.run_for_degrees(port.A, 20, 40)\nawait motor.run_for_degrees(port.A, -40, 40)\nawait motor.run_for_degrees(port.A, 20, 40)`) }],
    readouts: (w, m) => { const l = -turnOf(w, m, "kl"), r = -turnOf(w, m, "kr"); return [{ k: "Left wheel", v: `${r0(l)}°`, c: "in" }, { k: "Right wheel", v: `${r0(r)}°`, c: "out" }, { k: "Inner turns more by", v: `${r0(Math.abs(Math.abs(l) - Math.abs(r)))}°`, c: "ink" }]; },
    anatomy: [MOTOR, { tag: "kl", name: "Left knuckle", job: "Arm and wheel pointer on the motor's axle.", whole: true }, { tag: "kr", name: "Right knuckle", job: "Arm and wheel pointer on a free axle.", whole: true }, { tag: "rod", name: "Tie rod", job: "6 holes: shorter than the gap between the pivots, which makes the trapezoid.", whole: true }, FRAME()],
    build: () => {
      // arms 2 long, angled 60° below the line between the pivots (8 apart): their ends are 6 apart
      const b = new Build().frame(3, 13).driveAxle(3, 4);
      b.freeAxle(11, Y0, 4);
      const A = b.crank(3, 2, -Math.PI / 3, 1, "kl", Y0, C.azure);
      const B = b.crank(11, 2, -(2 * Math.PI) / 3, 1, "kr", Y0, C.azure);
      b.bar(7, A, B, 3, C.black, "rod").join(A, 2, 3).join(B, 2, 3);
      // the wheels, as pointers straight up (forward)
      b.crank(3, 3, Math.PI / 2, 4, "wl", Y0, C.yellow);
      b.crank(11, 3, Math.PI / 2, 4, "wr", Y0, C.yellow);
      return b.done("ackermann", "Ackermann steering", view(7, 9, 30));
    },
  },
];
