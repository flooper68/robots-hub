import { PLASTIC as C } from "../../parts/materials";
import { orient } from "../orient";
import type { World } from "../../sim/World";
import { at, Build, turn, view, Y0, type Model, type XY } from "../build";
import { deg, FRAME, handA, MOTOR, motor, mod360, pointOf, r0, r1, run, type Mechanism } from "../mech/kit";

/** Pin to pin, in holes: crank 2, crank axle to rocker pivot 4, rocker 5, leg 5 + 5. The parallelograms are 4 wide. */
const CRANK = 2, BASE = 4, ARM = 5, WIDE = 4;
/** The motor's axle, and the foot's lowest hole while it is on the ground: half a hole above the plate, which is 1 thick. */
const O: XY = [4, Y0], GROUND = 1.5, FOOT = 14;

/** The foot's lowest hole, in mm: along from the middle of the step, and up from the straight line. */
const foot = (w: World, m: Model) => { const [x, y] = pointOf(w, m, "foot", [FOOT, 0, 0]); return { along: (x - O[0] - BASE - WIDE) * 8, up: (y - GROUND) * 8 }; };
const tilt = (w: World, m: Model) => { const [x0, y0] = pointOf(w, m, "foot", [0, 0, 0]), [x, y] = pointOf(w, m, "foot", [FOOT, 0, 0]); return deg(Math.atan2(x - x0, y0 - y)); };
/** A program's goal: the motor has turned this far, and the foot is back on the ground in the middle of its step, upright. */
const ends = (turned: number) => (w: World, m: Model) => { const f = foot(w, m), a = motor(w); return Math.abs(a - turned) < 2 && Math.abs(f.along) < 1.5 && f.up < 0.3 && Math.abs(tilt(w, m)) < 0.2 ? undefined : `the motor is at ${r0(a)}°, not ${turned}°, or the foot isn't back: ${r1(f.along)} mm along and ${r1(f.up)} mm up`; };

const mechanism: Mechanism = {
  id: "lambda", name: "Chebyshev's walking leg", cat: "Walk & drive",
  oneLiner: "A crank goes round, and the foot goes straight along the ground, then up and back through the air.",
  how: [
    "The crank, the rocker, the long leg and the frame between the pivots are a four-bar linkage. The three moving bars look like the Greek letter lambda, λ. The top of the leg draws a mushroom cap: flat below, round above.",
    "Two parallelograms carry that motion to the foot. The bars opposite each other are equal, so the foot stays upright and every point of it draws the same cap.",
    "The flat part takes more than half of the turn. With a second leg half a turn behind, one foot would always be on the ground.",
  ],
  formula: "crank : pivots : rocker : leg = 2 : 4 : 5 : 10, step = 4 × crank = 64 mm",
  tryThis: "Turn the motor slowly from −90° to 90°. The foot goes 64 mm along and its height changes by less than 0.2 mm. Carry on to 270°: it rises 14 mm and comes back to where it began.",
  note: "This leg stands on its own base and shows the step without carrying anything. In the model the foot skims about half a millimetre above the plate, because its path is worked out exactly from the bars. Real pins have a little play, so a real foot hangs slightly lower and may brush the plate.",
  combines: ["cheby", "parallel", "fourbar"],
  hand: handA(),
  programs: [
    { title: "Ground, then air", desc: "Goes to the start of the step and stops. Half a turn along the ground, a stop, half a turn through the air, and on to the middle of the step, where it began.", code: run(`await motor.run_for_degrees(port.A, -90, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 180, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 180, 90)\nawait runloop.sleep_ms(1000)\nawait motor.run_for_degrees(port.A, 90, 90)`), check: ends(360) },
    { title: "Equal turns, nearly equal steps", desc: "Six turns of 30° along the ground. They move the foot 10, 11, 11, 11, 11 and 10 mm: its speed is almost even, so a body on such legs would move along evenly too. Then it goes back through the air to where it began.", code: run(`await motor.run_for_degrees(port.A, -90, 90)\nfor i in range(6):\n    await runloop.sleep_ms(700)\n    await motor.run_for_degrees(port.A, 30, 60)\nawait runloop.sleep_ms(700)\nawait motor.run_for_degrees(port.A, 270, 180)`), check: ends(360) },
    { title: "Four steps", desc: "Four turns without a stop, ending in the middle of a step, where the foot is on the ground.", code: run(`await motor.run_for_degrees(port.A, 1440, 300)`), check: ends(1440) },
  ],
  readouts: (w, m) => {
    const { along, up } = foot(w, m);
    return [
      { k: "Crank", v: `${r0(mod360(motor(w)))}°`, c: "in" },
      { k: "Foot", v: up < 0.3 ? "on the ground" : `${r1(up)} mm up`, c: "out" },
      { k: "Foot, along", v: `${r1(along)} mm`, c: "out" },
      { k: "Foot tilts", v: `${r1(Math.abs(tilt(w, m)))}°`, c: "ink" },
    ];
  },
  anatomy: [
    MOTOR,
    { tag: "crankArm", name: "Crank", job: "2 holes from axle to pin. The Beam 2 behind it locks it to the motor's axle.", whole: true },
    { tag: "leg", name: "Leg", job: "10 holes from the crank pin to the top. The rocker holds its middle, and its top draws the path of the step.", whole: true },
    { tag: "rocker", name: "Rocker", job: "5 holes from pivot to pin. With the crank it decides where the leg goes.", whole: true },
    { tag: "rocker2", name: "Second rocker", job: "Swings side by side with the first one and keeps the link level.", whole: true },
    { tag: "link", name: "Link", job: "Joins the two rockers and carries the second upper bar. It is always level.", whole: true },
    { tag: "upper", name: "Second upper bar", job: "As long as the upper half of the leg and parallel to it, so the foot can't tip over.", whole: true },
    { tag: "head", name: "Foot", job: "An L-beam and a long beam, pinned together as one piece. It moves without turning.", whole: true },
    { tag: "plate", name: "Ground", job: "The plate everything stands on. The foot goes along its top.", whole: true },
    FRAME("Holds the motor's axle and the two rocker pivots in one row, 4 holes apart."),
  ],
  trace: [{ tag: "foot", hole: [FOOT, 0, 0.6] }, { tag: "leg", hole: [2 * ARM, 0, 0.6] }],
  uses: {
    examples: [
      ["Walking excavators", "The biggest draglines are so heavy that crawler tracks would press too hard on the ground. On many of them a turning eccentric, a kind of crank, lifts a long shoe on each side, moves it on and puts it down, and the machine shuffles along."],
      ["Beach animals", "The Dutch artist Theo Jansen builds large wind-driven creatures that walk on sand. A crank drives each leg through a linkage with more bars than this one, and the foot's path is again flat below and round above."],
    ],
    history: "Pafnuty Chebyshev's walking machine used this linkage. It was shown at the Paris World's Fair of 1878 under the name plantigrade machine. Plantigrade animals, such as bears, walk on the whole sole of the foot.",
  },
  build: () => {
    const R1: XY = [O[0] + BASE, Y0], R2: XY = [R1[0] + WIDE, Y0];
    // at rest the crank points left: rocker, leg and level make 3-4-5 triangles, and the foot is in the middle of its step
    const A: XY = [O[0] - CRANK, Y0], B: XY = [A[0] + 3, Y0 + 4], P: XY = [A[0] + 6, Y0 + 8], side = (p: XY): XY => [p[0] + WIDE, p[1]];
    const lean = Math.atan2(4, 3), back = Math.PI - lean, B2 = side(B), P2 = side(P);
    const b = new Build();
    b.step("Ground, motor and frame", "Lay the base plate with a long side towards you. Push two black pins into its second row from the back: the third and the seventh hole from the left. Pin the motor behind the black Beam 15 with the two long pins, in the beam's third and seventh holes, and stand the motor on the black pins. Later, plug it into port A of the hub.").plate(9, 1);
    for (const x of [O[0] - 2, O[0] + 2]) b.pin([x, 1, -3], "y");
    b.beam(15, [0, Y0, 0], [0, 0, 0], C.black, "frame").motor(O[0]);
    b.step("Crank", "Push the axle through the fifth hole of the black beam into the motor. The Beam 2 locks onto it by its cross hole, and the yellow Beam 3 goes in front with its first hole on the end of the axle. A black pin joins the two, so they turn as one. Push the axle in until its end is level with the yellow beam: the leg passes right in front of it. Turn the crank until it points left.").driveAxle(O[0], 2);
    b.crank(O[0], CRANK, Math.PI, 1, "crank", Y0, C.yellow);
    b.step("Two rockers", "Put a long smooth pin through the ninth hole of the black beam and another through the thirteenth, each with a Beam 1 in front as a spacer. Press a Beam 7 onto each by its second hole; the hole below that isn't used. From this pin to the far end it is 5 holes. Both rockers flop about for now.");
    for (const [r, q, tag] of [[R1, B, "rocker"], [R2, B2, "rocker2"]] as const) b.beam(1, [...r, 1]).bar(7, at(r, -1, back), q, 2, C.azure, tag).longPin([...r, 1]);
    b.step("Leg", "Pin one end of the magenta Beam 11 to the end of the crank with a smooth pin. Nothing holds it up yet.").bar(11, A, P, 3, C.magenta, "leg").join(A, 2, 3);
    b.step("Link and second upper bar", "Put a long smooth pin through the top of the first rocker, the middle hole of the leg and one end of the magenta Beam 5. The other long smooth pin goes through the top of the second rocker, the second hole of the last Beam 7 and the other end of the Beam 5. Turn the crank: the Beam 5, the link, stays level all the way round.").bar(WIDE + 1, B, B2, 4, C.magenta, "link").bar(7, at(B2, -1, lean), P2, 3, C.azure, "upper").join(B, 2, 4).join(B2, 2, 4);
    b.step("Foot", "Pin the other black Beam 15 to the front of the L-beam with two black pins: its first two holes on the last two holes of the short arm, so that it hangs straight down. Then pin the L-beam to the front of the two upper bars with smooth pins, the end of its long arm to the leg and its corner to the second upper bar. Turn the crank by hand: the foot slides along just above the plate, then lifts and comes back, always upright. Stop with the crank pointing left: the programs start from there.").add("lbeam", [...P2, 4], { rot: orient([0, -1, 0], [-1, 0, 0]), args: { a: 3, b: 5, color: C.azure } }, "head")
      .beam(15, [P2[0], P2[1] - 1, 5], turn(-Math.PI / 2), C.black, "foot").join([P2[0], P2[1] - 1], 4, 5).join([P2[0], P2[1] - 2], 4, 5).join(P, 3, 4).join(P2, 3, 4);
    return b.done("lambda", "Chebyshev's walking leg", view(8, 9, 36));
  },
};
export default mechanism;
