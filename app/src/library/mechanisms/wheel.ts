import { PLASTIC as C } from "../../parts/materials";
import { Build, Q, type Model } from "../build";
import { handA, motor, pointAt, r0, run, turnOf, type Mechanism } from "../mech/kit";
import type { World } from "../../sim/World";

/** Wheel diameter in mm, and the height of its axle in holes. */
const D = 56, AXLE = D / 16;
/** How far the hub has moved forward from where it was built, in mm. */
const rolled = (w: World, m: Model) => (pointAt(w, m, "hub", [0, 0, 0]).x - m.project.placements[m.tags.hub].pos[0]) * 8;

const mechanism: Mechanism = {
  id: "wheel", name: "Wheel and axle", cat: "Walk & drive",
  oneLiner: "Turns rotation into rolling forward.",
  how: ["Both wheels are locked to one axle, and the axle is locked to the motor's rotor. They turn as one.", "The tyre grips the table and doesn't slide, so each turn lays one length of tyre along it.", "The wheels are 56 mm across, so that length is π × 56 = 176 mm. The red line follows one point of the tyre: it comes down to the table every 176 mm."],
  formula: "distance = turns × π × diameter",
  tryThis: "Drag the motor until the cart has rolled 200 mm and read its angle. Then work it out: 200 ÷ 176 × 360 = 409°.",
  note: "Here the wheels never slip. A real tyre is squashed a little by the weight and can slip on dust, so measure with a ruler and expect to be a few millimetres out. The cart only goes straight: steering needs two wheels that can turn at different speeds.",
  inForklift: { title: "Drive wheels", note: "The same 56 mm wheels, each with its own motor", href: "#/play/6" },
  combines: ["wheels", "diff", "odometer"],
  hand: handA(-180, 540),
  programs: [
    { title: "One turn", desc: "The marker goes once round and is at the bottom again, 176 mm further on.", code: run(`await motor.run_for_degrees(port.A, 360, 180)`) },
    { title: "Quarter turns", desc: "Stops four times in one turn and prints how far it has come: 44, 88, 132 and 176 mm.", code: run(`motor.reset_relative_position(port.A, 0)\nfor q in range(4):\n    await motor.run_for_degrees(port.A, 90, 90)\n    turns = motor.relative_position(port.A) / 360\n    print(round(turns * 3.1416 * ${D}), "mm")\n    await runloop.sleep_ms(800)`) },
    { title: "Drive 30 cm", desc: "Works out the degrees for a distance, then drives it. Change distance_mm to go somewhere else.", code: run(`wheel_mm = ${D}\ndistance_mm = 300\ndegrees = round(distance_mm / (3.1416 * wheel_mm) * 360)\nprint("turning the wheels", degrees, "degrees")\nawait motor.run_for_degrees(port.A, degrees, 300)`) },
  ],
  readouts: (w, m) => {
    // the wheel's own turn, clockwise seen from the right as positive
    const turns = -turnOf(w, m, "wheel") / 360, mm = rolled(w, m);
    return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Wheel turns", v: turns.toFixed(2), c: "ink" }, { k: "Rolled", v: `${r0(mm)} mm`, c: "out" }, { k: "Per turn", v: Math.abs(turns) < 0.01 ? "–" : `${r0(mm / turns)} mm`, c: "ink" }];
  },
  anatomy: [
    { tag: "motor", name: "Medium motor", job: "The axle goes right through its rotor and turns with it.", port: "A", device: "Medium motor" },
    { tag: "wheel", name: "Wheels and axle", job: "One long axle in the cross holes of the rotor and both wheels. It turns in a round hole of each back leg, and those carry the weight.", whole: true },
    { tag: "marker", name: "Marker", job: "Shows how far the wheel has turned. It is at the bottom once a turn." },
    { tag: "skid", name: "Front legs", job: "Two beams that slide along the table on their round ends. They hold up the front, which would otherwise tip down round the axle." },
    { tag: "hub", name: "Hub", job: "The body of the cart, and the power for the motor. The legs are pinned to its sides.", whole: true },
  ],
  trace: [{ tag: "wheel", hole: [0, -AXLE, 0.9] }],
  uses: {
    examples: [["Railway carriages", "The two wheels of a pair are fixed to one axle and turn together, as they do here."], ["Robots and cars", "Counting wheel turns is how a robot knows how far it has driven, and how a car measures its mileage."], ["Measuring wheels", "Surveyors and road builders push a wheel on a stick. It counts its turns and shows the distance."]],
    history: "One of the oldest wooden wheels ever found, more than 5,000 years old, comes from the Ljubljana Marshes in Slovenia. Its axle was found with it, and turned together with the wheels, like this one.",
  },
  build: () => {
    const b = new Build(), back = -4, front = 4;
    b.step("Motor and first leg", "Find the flat side of the motor, away from its rotor. Push a pin into the hole on each side of the axle hole there. Lay a Beam 7 across the motor and press its first and third holes onto the pins. Its second hole is now in line with the axle hole: look through to check. Hold the beam upright, on the left of the motor. The motor's long end should point forward; if it points back at you, press the beam on the other way round.")
      .add("motorM", [back, AXLE, -0.5], { rot: [0, 0, Math.PI], args: { port: "A" } }, "motor").pin([back, AXLE - 1, -3.5]).pin([back, AXLE + 1, -3.5]).beam(7, [back, AXLE - 1, -4], [0, 0, Q], C.azure, "leg");
    b.step("Hub", "The hub's USB end is the front. Push two pins into the leg's fourth and sixth holes. Press the hub onto them with the column of three holes at the back of its left side, the pins in the lowest and the highest. The hub now rests on the motor. Pin the second leg to the right side in the same way, level with the first.")
      .add("hub", [0, AXLE + 3.5, 0], {}, "hub").pin([back, AXLE + 2, -3.5]).pin([back, AXLE + 4, -3.5])
      .pin([back, AXLE + 2, 3.5]).pin([back, AXLE + 4, 3.5]).beam(7, [back, AXLE - 1, 4], [0, 0, Q], C.azure);
    b.step("Front legs", "At the front, push two pins into the lowest two holes of the column on each side of the hub. Press a Beam 7 onto each pair with its top two holes. These legs reach 2 holes lower than the back ones, down to the table.");
    for (const s of [-1, 1]) b.pin([front, AXLE + 2, s * 3.5]).pin([front, AXLE + 3, s * 3.5]).beam(7, [front, 0.5, s * 4], [0, 0, Q], C.azure, s > 0 ? "skid" : undefined);
    b.step("Axle and wheels", "Push the long axle through the second hole of one back leg, through the motor's rotor and out through the other leg, until one and a half holes stick out on each side. Put a half bush on each end, against the leg, then a wheel, until the end of the axle is level with the spokes. The half bushes keep the tyres off the legs.")
      .axle(12, [back, AXLE, 0]);
    for (const s of [-1, 1]) b.add("halfBush", [back, AXLE, s * 4.75]).add("wheel", [back, AXLE, s * 5.5], { args: { d: D, w: 14 } }, s > 0 ? "wheel" : undefined);
    b.step("Marker", "Turn the wheels until a spoke of the right one points straight down. Push a long pin one hole deep into that spoke's outer hole and press a Beam 1 onto its other end. It is also a handle to turn the wheels by. Plug the motor into port A and tuck the cable under the hub, away from the wheels. Mark the table below the Beam 1, roll the cart until it is at the bottom again, and measure: 176 mm.")
      .longPin([back, AXLE - 2, 6.5]).beam(1, [back, AXLE - 2, 7.5], [0, 0, 0], C.yellow, "marker");
    return b.done("wheel", "Wheel and axle", { pos: [-8, 21, 54], target: [15, 1, 0] });
  },
};
export default mechanism;
