import { PLASTIC as C } from "../../parts/materials";
import { Build, Q } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, slideOf, type Mechanism } from "../mech/kit";

const RACK_MM = 12 * 3.2; // a 12-tooth gear moves a rack 38.4 mm per turn

const mechanism: Mechanism = {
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
  uses: {
    examples: [["Drawers", "Metal runners let a drawer slide in and out but not tip."], ["3D printers and CNC machines", "Smooth rails guide the print head precisely in one direction each."], ["Lifts", "Guide rails in the shaft keep the car moving straight up and down."]],
  },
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
};
export default mechanism;
