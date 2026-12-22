import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, keepTurning, MOTOR, motor, r0, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

const ratio = (a: number, b: number) => (Math.abs(a) < 0.5 ? "–" : `1 : ${Number(Math.abs(b / a).toFixed(2))}`);

const mechanism: Mechanism = {
  id: "belt", name: "Belt and pulleys", cat: "Turn & time",
  oneLiner: "Passes a turn across a gap, the same way round.",
  how: ["A stretched rubber belt sits in the grooves of two pulleys. It grips them by friction, so turning one pulls the other round.", "Both pulleys turn the same way. Two gears that mesh turn opposite ways.", "Loaded too hard, the belt slips. The far side loses some turn, but the motor isn't stopped when something jams."],
  formula: "far pulley's turns = motor's turns × driving pulley ÷ far pulley (equal sizes here, so 1 : 1)",
  tryThis: "On the real one, pinch the far pulley while the motor turns: the belt slips and the motor carries on. Let go, and the two pointers turn together again, but no longer in step.",
  note: "On screen the belt never slips, so the pointers stay exactly in step. A real belt creeps a little, and they slowly drift apart.",
  combines: ["xbelt", "gear", "idler"],
  hand: handA(),
  programs: [
    turnBy(360, 180, "One turn", "Watch both pointers: same speed, same way, back at the top together."),
    { title: "There and back", desc: "Half a turn one way, a pause, half a turn back. The far pulley follows both ways.", code: run(`await motor.run_for_degrees(port.A, 180, 180)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 180)`) },
    keepTurning(3000, 300),
  ],
  // a body's own angle may count the other way from the motor's: show the far one in the motor's sense
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Far pulley", v: `${r0(motor(w) * a < 0 ? -b : b)}°${way(a, b)}`, c: "out" }, { k: "Motor : far pulley", v: ratio(a, b), c: "ink" }]; },
  anatomy: [
    MOTOR,
    { tag: "in", name: "Driving pulley", job: "Locked on the motor's axle, with a pointer in front.", whole: true },
    { tag: "belt", name: "Belt", job: "The large yellow one, 33 mm across before it is stretched. One run pulls, the other comes back." },
    { tag: "out", name: "Far pulley", job: "The same size, so it turns as fast as the first.", whole: true },
    { tag: "bearing", name: "Second beam", job: "Gives the far axle a second hole to run in, so the belt can't pull it crooked." },
    FRAME("The beam everything is fixed to, and the open frame it stands on."),
  ],
  uses: {
    examples: [["Car engines", "A belt at the end of the engine drives the alternator from the crankshaft, and often the water pump and air conditioning too."], ["3D printers", "Belts with teeth, which can't slip, move the print head."], ["Washing machines and treadmills", "In many of them a belt carries the motor's turn to the drum or the roller."]],
    history: "Before electric motors, one steam engine or water wheel often drove a whole factory: a long shaft turned under the ceiling, and a leather belt ran down from it to each machine.",
  },
  // pulleys are half a hole thick: a half bush behind each fills layer 1 and keeps the rim off the beam.
  // The groove's bottom is 1.37 holes from the middle, so the middle of the belt runs at 1.47.
  build: () => new Build().frame(3, 9)
    .step("Second hole for the far axle", "Pin the short beam behind the right-hand end of the long one. The far axle will run through both, so the belt can't pull it crooked.")
    .beam(3, [6, Y0, -1], [0, 0, 0], C.darkGrey, "bearing").pin([6, Y0, -0.5]).pin([8, Y0, -0.5])
    .step("Driving pulley", "Push the axle through the beam into the motor. Slide on the half bush, then the pulley: the half bush keeps the pulley's rim off the beam.")
    .driveAxle(3, 2).add("halfBush", [3, Y0, 0.75]).add("pulley", [3, Y0, 1.25], {}, "in")
    .step("Far pulley", "Push the axle through both beams. A bush goes on behind, a half bush and the pulley in front. Leave a hair of play: it should spin freely with a flick.")
    .axle(5, [7, Y0, 0]).bush([7, Y0, -2]).add("halfBush", [7, Y0, 0.75]).add("pulley", [7, Y0, 1.25], {}, "out")
    .step("Belt", "Lay the large yellow belt in the groove of one pulley and stretch it over the other. Turn one pulley by hand: the other goes the same way.")
    .add("belt", [3, Y0, 1.25], { args: { len: 4, r: 1.47, color: C.yellow } }, "belt")
    .step("Pointers", "Turn the motor by hand until one arm of its axle's cross points up, and slide a pointer on, pointing up. Hold it there and turn the far pulley, letting the belt slip, until its pointer can point up too.")
    .pointer(3, 2, "inPtr").pointer(7, 2, "outPtr")
    .done("belt", "Belt and pulleys", view(5, 6.5, 24)),
};
export default mechanism;
