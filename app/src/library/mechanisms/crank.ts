import { PLASTIC as C } from "../../parts/materials";
import { Build, turn, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, mod360, r0, r1, run, slideOf, type Mechanism } from "../mech/kit";


const mechanism: Mechanism = {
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
  uses: {
    examples: [["Car engines", "The same linkage run backwards: pistons push connecting rods, which turn the crankshaft."], ["Sewing machines", "A crank turns the motor's rotation into the needle's up-and-down."], ["Jigsaws and pumps", "Back-and-forth cutting and pumping, all from a spinning motor."]],
    history: "A Roman sawmill at Hierapolis, in what is now Turkey, used a crank and connecting rod to saw stone with a water wheel about 1,700 years ago.",
  },
  build: () => new Build().frame(3)
    .driveAxle(3, 1).add("beam2", [3, Y0, 1], { rot: turn(Math.PI / 2) }, "crank")
    .pin([3, Y0 + 1, 1.5]).add("link", [3, Y0 + 1, 2], {}, "rod")
    .beam(7, [8, Y0 + 1, 0], [0, 0, 0], C.azure, "slider").longPin([8, Y0 + 1, 1])
    .done("crank", "Crank and slider", view(7, 7.5, 30)),
};
export default mechanism;
