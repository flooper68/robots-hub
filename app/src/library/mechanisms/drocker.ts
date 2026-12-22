import { PLASTIC as C } from "../../parts/materials";
import { Build, meet, view, Y0, type Model, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, motor, pointOf, r0, run, turnOf, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

/** Pin to pin, in holes: the two sides, the link, and the frame between the two pivots. */
const SIDE = 4, LINK = 6, BASE = 8;

/** The angle between the link and the right side, at the pin that joins them: 180° is one straight line. */
function corner(w: World, m: Model) {
  const pin = pointOf(w, m, "link", [LINK, 0, 0]), a = pointOf(w, m, "link", [0, 0, 0]), o = pointOf(w, m, "right", [0, 0, 0]);
  const u = [a[0] - pin[0], a[1] - pin[1]], v = [o[0] - pin[0], o[1] - pin[1]];
  return deg(Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))))));
}

const mechanism: Mechanism = {
  id: "drocker", name: "Double rocker", cat: "Linkages",
  oneLiner: "When no bar is short enough, neither side can go round.",
  how: [
    "Pin to pin, the sides are 4 holes, the link 6 and the frame 8. Shortest + longest is more than the other two together, so no bar can go right round.",
    "Lean the left side outwards: after 33° the link and the right side make one straight line. They can't reach any further, so it locks. The other way the same happens at 184°, on the underside: 216° in all, never a full turn.",
    "On the way there, at 53°, the left side and the link are in line. The right side has reached its own end, and turns back.",
  ],
  formula: "4 + 8 > 4 + 6 → both rock",
  tryThis: "Move the motor slowly past 53° and watch the right side stop and come back while the left one goes on.",
  combines: ["fourbar", "ackermann"],
  hand: handA(-30, 180, "Motor A (left side)"),
  programs: [
    { title: "Rock", desc: "25° each way, twice. The further they lean, the more the two angles differ.", code: run(`for i in range(2):\n    await motor.run_for_degrees(port.A, -25, 60)\n    await motor.run_for_degrees(port.A, 50, 60)\n    await motor.run_for_degrees(port.A, -25, 60)`) },
    { title: "From end to end", desc: "Outwards until it nearly locks, then over and underneath to the other end, and back to the start.", code: run(`await motor.run_for_degrees(port.A, -30, 40)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, 210, 60)\nawait runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -180, 60)`) },
  ],
  readouts: (w, m) => {
    const c = corner(w, m);
    return [
      { k: "Left side", v: `${r0(motor(w))}°`, c: "in" }, { k: "Right side", v: `${r0(-turnOf(w, m, "right"))}°`, c: "out" },
      { k: "Link to right side", v: `${r0(c)}°${c > 155 ? " · nearly straight" : ""}`, c: c > 155 ? "warn" : "ink" },
    ];
  },
  anatomy: [
    MOTOR,
    { tag: "left", name: "Left side", job: "4 holes from pivot to pin. The motor turns it.", whole: true },
    { tag: "link", name: "Link", job: "6 holes from pin to pin. It pulls and pushes the right side.", whole: true },
    { tag: "right", name: "Right side", job: "4 holes from pivot to pin. It turns freely on a smooth pin and goes where the link takes it.", whole: true },
    FRAME("The long beam on the motor is the fourth bar: 8 holes from pivot to pivot."),
  ],
  uses: {
    examples: [
      ["Steering", "Many tractors and lorries have a solid front axle. Seen from above, the axle, an arm on each wheel and the rod between the arms are these four bars. In a bend the inner wheel turns more than the outer one."],
      ["Harbour cranes", "In a double-lever crane two rocking arms carry the top jib, so the load stays at nearly the same height while it moves in and out."],
    ],
    history: "The rule about the shortest and the longest bar is named after Franz Grashof, a German engineer of the 19th century.",
  },
  build: () => {
    const O1: XY = [3, Y0], O2: XY = [O1[0] + BASE, Y0];
    // at rest the link is level and the four bars make a trapezoid: both sides lean in by the same angle
    const lean = Math.acos((BASE - LINK) / 2 / SIDE);
    const b = new Build().frame(3, 13)
      .step("Left side", "Pin the short beam to the front of the 5-hole beam, its cross hole over the end hole. Push the axle through both, then through the frame into the motor, until its end is level with the short beam. The cross hole makes the beams turn with the axle.")
      .driveAxle(3, 2);
    const A = b.crank(3, SIDE, lean, 2, "left", Y0, C.azure, true);
    const B = meet(A, LINK, O2, SIDE, 1);
    b.step("Right side", "Pin the other 5-hole beam to the frame, 8 holes to the right of the axle. On a smooth pin it falls over by itself, and that is right.")
      .bar(5, O2, B, 1, C.magenta, "right").join(O2, 0, 1)
      .step("Link", "Join the tops of the two sides with the 7-hole beam, on two smooth pins. Turn the left side by hand until the link is level: the programs start from here.")
      .bar(7, A, B, 2, C.yellow, "link").join(A, 1, 2).join(B, 1, 2);
    return b.done("drocker", "Double rocker", view(7, 8, 30));
  },
};
export default mechanism;
