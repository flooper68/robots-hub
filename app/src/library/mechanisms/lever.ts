import type { World } from "../../sim/World";
import { PLASTIC as C } from "../../parts/materials";
import { at, Build, Q, turn, Y0, type Model, type XY } from "../build";
import { FRAME, handA, MOTOR, pointOf, r1, run, type Mechanism } from "../mech/kit";
import { orient } from "../orient";

/** The motor's axle and the pivot, and three holes of the lever, counted from its left end: where it is pushed, where it swings, and where the load hangs. */
const X0 = 2, PIVOT: XY = [11, Y0], PUSHED = 1, MIDDLE = 7, LOADED = 10;
/** As built the pushed hole is half a hole up. */
const TILT = Math.asin(0.5 / (MIDDLE - PUSHED));
const on = (hole: number): XY => at(PIVOT, hole - MIDDLE, -TILT);
/** How far the motor's foot (3 holes along its arm and 1 down) is above the lever's middle line, with the arm at this angle. Beam on beam it is 0.9. */
const above = (a: number) => (X0 + 3 * Math.cos(a) + Math.sin(a) - PIVOT[0]) * Math.sin(TILT) + (3 * Math.sin(a) - Math.cos(a)) * Math.cos(TILT);
/** The arm's angle as built: turned down until its foot lies on the lever. */
const ARM = (() => { let lo = 0, hi = Math.PI / 2; for (let k = 0; k < 40; k++) { const a = (lo + hi) / 2; if (above(a) > 0.91) hi = a; else lo = a; } return hi; })();
/** How far down the motor turns to push the hole 2.5 holes, 20 mm, down. */
const DOWN = 49;

/** How far a hole of the lever has gone up since the start, in mm. */
const up = (w: World, m: Model, hole: number) => (pointOf(w, m, "lever", [hole, 0, 0])[1] - on(hole)[1]) * 8;
/** For the page: the parts settle by a tenth of a millimetre after the start, which isn't a movement down. */
const mm = (d: number) => r1(Math.max(0, d));
/** The two arms in holes: from the pivot to where the foot lies on the lever, and from the pivot to the load's pin. */
function arms(w: World, m: Model) {
  const [px, py] = m.project.placements[m.tags.pivot].pos, [fx, fy] = pointOf(w, m, "arm", [1, 0, 0]), [lx, ly] = pointOf(w, m, "lever", [LOADED, 0, 0]);
  const load = Math.hypot(lx - px, ly - py);
  return [((px - fx) * (lx - px) + (py - fy) * (ly - py)) / load, load];
}

const mechanism: Mechanism = {
  id: "lever", name: "Lever", cat: "Linkages", engine: "dynamic",
  oneLiner: "A bar on a pivot swaps distance for force.",
  how: [
    "The lever swings on one pin, the pivot. The motor's push, the effort, comes down 6 holes from it. The load hangs 3 holes from it, on the other side.",
    "The long side goes down 20 mm and the load rises 10 mm: half as far, but with twice the force of the push.",
    "The pivot can also be at one end. With the load in the middle, as in a wheelbarrow, you still gain force. With the effort in the middle, as in tweezers, you gain distance.",
  ],
  formula: "effort × its arm = load × its arm, so force × = 6 ÷ 3 = 2",
  tryThis: "On the real one, move the pivot pin three holes towards the motor, in both beams. The arms are now 3 and 6 holes, and it all turns round: a push of 18 mm lifts the load 36 mm, but the motor has to push about twice as hard as the load weighs. The wheel hangs lower now and starts on the frame.",
  note: "The motor's foot slides a little along the lever as it turns, so the effort's arm changes between 5.8 and 6.3 holes. The numbers leave out friction and the weight of the lever itself.",
  combines: ["balance", "catapult"],
  hand: handA(0, DOWN, "Motor A (arm)"),
  programs: [
    {
      title: "Lift and hold", desc: "The arm turns down 49° and stays there. The long side goes down 20 mm, the load up 10.", code: run(`await motor.run_for_degrees(port.A, ${DOWN}, 45)`),
      check: (w, m) => { const e = -up(w, m, PUSHED), l = up(w, m, LOADED); return Math.abs(e - 20) < 1 && Math.abs(l - 10) < 0.5 ? undefined : `the long side is ${r1(e)} mm down and the load ${r1(l)} mm up, not 20 and 10`; },
    },
    {
      title: "Four small pushes", desc: "Each push moves the long side about 5 mm and the load about half of that. Then the arm goes back, and the load's own weight brings the lever down again on its side.", code: run(`for push in range(4):\n    await motor.run_for_degrees(port.A, 12, 45)\n    await runloop.sleep_ms(800)\nawait motor.run_for_degrees(port.A, -48, 45)\nawait runloop.sleep_ms(500)`),
      check: (w, m) => { const l = up(w, m, LOADED); return Math.abs(l) < 1 ? undefined : `the load is ${r1(l)} mm from where it started`; },
    },
  ],
  readouts: (w, m) => {
    const [e, l] = arms(w, m);
    return [{ k: "Long side down", v: `${mm(-up(w, m, PUSHED))} mm`, c: "in" }, { k: "Load up", v: `${mm(up(w, m, LOADED))} mm`, c: "out" }, { k: "Arms", v: `${r1(e)} and ${r1(l)} holes`, c: "ink" }, { k: "Force ×", v: r1(e / l), c: "out" }];
  },
  anatomy: [
    MOTOR,
    { tag: "arm", name: "Motor arm", job: "An L-beam 2×4 locked on the motor's axle. Its short leg is a foot that lies on the lever: it can push down, but not pull up.", whole: true },
    { tag: "lever", name: "Lever", job: "A Beam 11. The pivot is in its eighth hole from the left, the load in its last.", whole: true },
    { tag: "pivot", name: "Pivot", job: "The one point of the lever that stays where it is. A smooth pin, so the lever swings easily." },
    { tag: "load", name: "Load", job: "A wheel, hung from the lever's last hole by a Beam 3. Its weight pulls straight down on that hole.", whole: true },
    FRAME("Holds the motor and the pivot. Its other holes are other places for the pivot."),
  ],
  trace: [{ tag: "lever", hole: [PUSHED, 0, 0.6] }, { tag: "load", hole: [0, 1, 1] }],
  uses: {
    examples: [["Crowbars", "The bend rests on something solid close to the load, and you push on the other end, far away."], ["Claw hammers", "The head rolls on the wood close to the nail, while your hand pulls at the end of the handle."], ["Pliers", "Two levers share one pivot. The handles are long and the jaws are short, so the jaws grip harder than your hand."]],
    history: "Archimedes of Syracuse set out the law of the lever, and his reasons for it, in the 3rd century BC, in his work On the Equilibrium of Planes.",
  },
  build: () => {
    const [ux, uy] = [Math.cos(ARM), Math.sin(ARM)], [lx, ly] = on(LOADED), b = new Build().frame(X0, 15, X0 + 5);
    b.step("Lever", "Push a smooth pin into the twelfth hole of the black beam, counted from the left. Put the eighth hole of the Beam 11 on it. That pin is the pivot: 7 holes of the lever are on its left and 3 on its right. The lever should swing easily.")
      .beam(11, [...on(0), 1], turn(-TILT), C.magenta, "lever").add("pin", [...PIVOT, 0.5], {}, "pivot");
    b.step("Load", "Hang the Beam 3 from the lever's last hole with a smooth pin. Push the long smooth pin through its lowest hole and put the wheel on it, by the inner hole of a spoke. The Beam 3 keeps the wheel clear of the lever, and lets it hang straight down whatever the lever does. Let go: the load side drops.")
      .beam(3, [lx, ly, 2], [0, 0, -Q], C.yellow, "strap").add("pin", [lx, ly, 1.5]).add("longPin", [lx, ly - 2, 3]).add("wheel", [lx, ly - 3, 3.4], { args: { d: 56, w: 14 } }, "load");
    b.step("Motor arm", "Push the axle through the third hole of the black beam into the motor. Hold the lever so that its left end is half a hole higher than the black beam. Press the L-beam onto the axle by the cross hole at the end of its long leg, with its short leg lying on the lever: turn the axle until it fits. The programs start from here. Turn the arm down by hand and watch both sides: the load goes up about half as far as the foot goes down. Then turn it back up.")
      .driveAxle(X0, 1).add("lbeam", [X0 + 3 * ux, Y0 + 3 * uy, 1], { rot: orient([uy, -ux, 0], [-ux, -uy, 0]), args: { a: 2, b: 4, color: C.yellow } }, "arm");
    // from the left and above, so that the wheel doesn't hide the pivot
    return b.done("lever", "Lever", { pos: [4, 19, 31], target: [7.7, 6, 1] });
  },
};
export default mechanism;
