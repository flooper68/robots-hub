import { PLASTIC as C } from "../../parts/materials";
import { Build, view, Y0 } from "../build";
import { FRAME, handA, MOTOR, motor, r0, r1, run, turnBy, turnOf, way, type Mechanism } from "../mech/kit";

/** The pulleys and the belt, clear of the frame by the half bush between them. */
const Z = 1.25;
/** Middle of the belt in the pulley's groove, in holes: the groove's bottom is 11 mm out, the belt 1.6 mm thick. */
const R = 1.47;

const mechanism: Mechanism = {
  id: "xbelt", name: "Crossed belt", cat: "Turn & time",
  oneLiner: "Cross the belt into a figure of eight and the far pulley turns the other way.",
  how: ["Each run of the belt goes from the top of one pulley to the bottom of the other. When the top of the near pulley moves right, the belt moves the bottom of the far one right, and that turns it the other way.", "The pulleys are the same size, so the speed stays the same.", "A crossed belt touches about 250° of each pulley instead of 180°, so it grips better. The price is that the two runs rub where they cross."],
  formula: "ratio = −1 (same speed, other way)",
  tryThis: "Lift the belt off the far pulley, take out the twist and put it back on. Now both pointers turn the same way.",
  note: "The belt here never slips. A real one creeps a little and slips if you hold the far pulley, so after many turns the pointers no longer match.",
  combines: ["belt", "idler"],
  hand: handA(),
  programs: [
    turnBy(360, 180, "Other way round", "One turn: the pointers set off in opposite directions, pass the bottom together and finish at the top."),
    { title: "There and back", desc: "Half a turn one way, then half a turn back. When the motor changes direction, so does the far pulley.", code: run(`await motor.run_for_degrees(port.A, 180, 120)\nawait runloop.sleep_ms(500)\nawait motor.run_for_degrees(port.A, -180, 120)`) },
    turnBy(3600, 720, "Ten turns", "Here both pointers finish at the top. On the table, see how far from the top the far one stops: that is how much the belt has slipped."),
  ],
  readouts: (w, m) => { const a = turnOf(w, m, "in"), b = turnOf(w, m, "out"); return [
    { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Far pulley", v: `${r0(Math.abs(b))}°${way(a, b)}`, c: "out" }, { k: "Far pulley ÷ motor", v: Math.abs(a) < 1 ? "–" : r1(b / a).replace("-", "−"), c: "ink" }]; },
  anatomy: [MOTOR,
    { tag: "in", name: "Driving pulley", job: "On the motor's axle, with a pointer in front.", whole: true },
    { tag: "belt", name: "Crossed belt", job: "A rubber belt in a figure of eight. It is stretched, so it presses into both grooves and grips." },
    { tag: "out", name: "Driven pulley", job: "Turns at the same speed, the other way.", whole: true },
    FRAME("Holds the two axles 5 holes apart. The belt pulls the pulleys towards each other, so the far axle runs through two beams, which keeps it straight.")],
  uses: {
    examples: [["Workshop lathes", "Many old lathes had two belts from the same shaft, one straight and one crossed. Moving a lever from one to the other made the lathe run backwards."], ["Threshing machines", "A long belt from a steam engine or a tractor drove them. It was often crossed, which also kept the long runs from flapping."], ["Spinning wheels", "On some of them, crossing the drive cord turns the spindle the other way, and the yarn is twisted the other way too."]],
    history: "In factories of the 1800s, one steam engine or water wheel turned long shafts under the ceiling, and leather belts brought the turn down to each machine. Crossing a belt was a common way to run a machine in the opposite direction.",
  },
  build: () => new Build().frame(2, 9)
    .step("A second hole for the far axle", "Pin the short beam behind the right end of the long one. Its middle hole lines up with the hole in front of it: an axle through both can't tilt when the belt pulls on it.")
    .beam(3, [6, Y0, -1], [0, 0, 0], C.yellow).pin([6, Y0, -0.5]).pin([8, Y0, -0.5])
    .step("Driving pulley", "Push the axle through the long beam into the motor. Slide on a half bush, which keeps the pulley from rubbing on the beam, and then the pulley. Leave the pulley's rubber tyre off: the belt needs the groove.")
    .driveAxle(2, 2).add("halfBush", [2, Y0, 0.75]).add("pulley", [2, Y0, Z], {}, "in")
    .step("Driven pulley", "Push the axle through both beams and put the bush on behind, so it can't slide out. Add a half bush and the other pulley in front. It should spin freely.")
    .axle(5, [7, Y0, 0]).bush([7, Y0, -2]).add("halfBush", [7, Y0, 0.75]).add("pulley", [7, Y0, Z], {}, "out")
    .step("Crossed belt", "Take a large yellow belt. Loop it round one pulley, give it half a twist and stretch it over the other. Turn one pulley by hand: the other goes the opposite way.")
    .add("belt", [2, Y0, Z], { args: { len: 5, r: R, color: C.yellow, crossed: 1 } }, "belt")
    .step("Pointers", "Turn the motor until a short beam pushed onto its axle points straight up. Hold it there and turn the far pulley, letting the belt slip, until the second beam points up too.")
    .pointer(2, 2, "inPtr").pointer(7, 2, "outPtr")
    .done("xbelt", "Crossed belt", view(4.5, 7.5, 24)),
};
export default mechanism;
