import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0, type XY } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Workshop toggle clamps", "Pushing the handle past the straight-line point locks the clamp shut with huge force."], ["Locking pliers", "A toggle linkage in the handles locks the jaws on a bolt."], ["Stone crushers", "Jaw crushers use a toggle to squeeze rock with enormous force."]],
  },
  build: () => {
    // crank: a Beam 2 in layer 2 with its 3-hole arm behind it in layer 1; link in layer 2; slider on the frame
    const b = new Build().frame(3).driveAxle(3, 2);
    const P = b.crank(3, 2, Math.PI / 2, 2, "crank", Y0, C.azure, true);
    const S: XY = [P[0] + Math.sqrt(25 - 1), Y0 + 1];
    b.bar("link", P, S, 2, C.black, "link").join(P, 1, 2);
    b.beam(7, [S[0] - 2, Y0 + 1, 0], [0, 0, 0], C.azure, "slider").join(S, 0, 2);
    return b.done("toggle", "Toggle clamp", view(7, 8.5, 28));
  },
};
export default mechanism;
