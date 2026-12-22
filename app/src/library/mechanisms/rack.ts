import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, run, slideOf, type Mechanism } from "../mech/kit";

const RACK_MM = 12 * 3.2; // a 12-tooth gear moves a rack 38.4 mm per turn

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
