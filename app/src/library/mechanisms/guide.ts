import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { Build, Q, Y0, type Model } from "../build";
import { handA, MOTOR, motor, pointAt, r0, r1, run, type Mechanism } from "../mech/kit";

const PER_TURN = 38.4; // mm the rack moves in one turn of a 12-tooth gear: 12 teeth × 3.2 mm
const RAIL = -2, SIDE = RAIL + 1; // x of the rail, and of the carriage's side beam and rack next to it
const LOW = 6.5; // height of the middle of the carriage as built: the rack stands on the table

/** How far the front plate is from where it was built, in mm: up, and off the rail's line (left, right, forwards or back). */
const moved = (w: World, m: Model) => {
  const p = pointAt(w, m, "carriage", [0, 0, 0]);
  return { up: (p.y - LOW) * 8, off: Math.hypot(p.x - RAIL, p.z - 3) * 8 };
};
/** Go to each height in turn. The angle is worked out from the start each time, so rounding never adds up. */
const floors = (heights: string, speed: number, wait: number) => run(`at = 0\nfor mm in ${heights}:\n    target = round(mm / ${PER_TURN} * 360)\n    await motor.run_for_degrees(port.A, target - at, ${speed})\n    at = target\n    print("Height", mm, "mm")\n    await runloop.sleep_ms(${wait})`);

const mechanism: Mechanism = {
  id: "guide", name: "Linear guide", cat: "Lift & slide",
  oneLiner: "A sleeve round a rail can slide along it, and do nothing else.",
  how: [
    "The carriage is a sleeve: a beam on each side of the rail, a plate in front and a plate behind.",
    "Left, right, forwards and back are blocked, and it can't tip or twist. Only up and down are left.",
    "The rack pushes beside the rail, not in line with it, which tries to tip the carriage. The rail holds it straight. A long sleeve does that better than a short one.",
  ],
  formula: "3 ways to slide + 3 ways to turn − 5 blocked = 1 left",
  tryThis: "Turn motor A to 375°. The height goes up to 40 mm, and the distance off the line stays 0. If you built it, push the carriage sideways, pull it forwards and twist it: it wobbles a little and stays on.",
  note: "Real beams are a fraction of a millimetre thinner than the space between them, or they wouldn't slide. So the carriage you build wobbles a little. The model leaves that out.",
  inForklift: { title: "Masts and carriage", note: "Steps 10, 11 and 14 · Mast feet, masts, carriage", href: "#/play/14" },
  combines: ["rack", "slowrack"],
  hand: handA(0, 375),
  programs: [
    { title: "Up and down", desc: "Lift the carriage 40 mm, wait, and lower it again.", code: run(`degrees = round(40 / ${PER_TURN} * 360)\nprint("40 mm needs", degrees, "degrees")\nawait motor.run_for_degrees(port.A, degrees, 200)\nawait runloop.sleep_ms(400)\nawait motor.run_for_degrees(port.A, -degrees, 200)`) },
    { title: "Three floors", desc: "Stop at 20 mm and 40 mm like a lift, then go back down.", code: floors("[20, 40, 0]", 200, 800) },
    { title: "One millimetre at a time", desc: "Ten steps of 1 mm, 9 or 10 degrees each, then back down.", code: floors("[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0]", 100, 300) },
  ],
  readouts: (w, m) => { const p = moved(w, m); return [{ k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }, { k: "Height", v: `${r1(p.up)} mm`, c: "out" }, { k: "Off the line", v: `${r1(p.off)} mm`, c: "ink" }]; },
  anatomy: [
    MOTOR,
    { tag: "rail", name: "Rail", job: "The front beam. A spacer at each end holds it one hole away from the mast, so there is room behind it for the carriage's back plate." },
    { tag: "carriage", name: "Carriage", job: "Two side beams and two plates round the rail, with the rack locked to the longer side beam.", whole: true },
    { tag: "in", name: "Pinion", job: "The 12-tooth gear on the motor's axle. It pushes the rack up or down.", whole: true },
    { tag: "mast", name: "Mast and foot", job: "The back beam is pinned to the motor in three places. The motor stands on an open frame.", whole: true },
  ],
  uses: {
    examples: [["Drawers", "A runner on each side lets a drawer slide in and out, but not drop or turn."], ["3D printers", "The print head slides along rails or rods, so it draws straight lines."], ["Lifts", "Shoes or rollers on the car run along steel rails in the shaft, so it can't swing or turn."]],
    history: "Around 1800 the English engineer Henry Maudslay built lathes that carried the cutting tool along straight iron bars. The guide kept the cut straight, not a steady hand.",
  },
  build: () => {
    const b = new Build();
    b.step("Motor and mast", "Pin the large motor upright on the back edge of the frame with two black pins, its rotor facing forwards. Then stand a 15-hole beam in front of its left side and pin it on with three long pins, in the beam's 2nd, 4th and 8th holes from the bottom. This is the mast.").foot(-1);
    b.add("motorL", [0, Y0, -1.5], { rot: [0, 0, Q], args: { port: "A" } }, "motor");
    for (const x of [-2, 2]) b.pin([x, 1, -3], "y");
    b.beam(15, [RAIL, 1.5, 0], [0, 0, Q], C.black, "mast");
    for (const y of [2.5, 4.5, Y0]) b.longPin([RAIL, y, -1]);
    b.step("Pinion", "Push the axle into the rotor and the gear onto its end, right up to the rotor. Later the carriage is in the way.").axle(3, [0, Y0, -1]).gear(12, [0, Y0, 0], "in");
    b.step("Rail", "The second 15-hole beam goes in front of the mast, with a one-hole spacer between them at the bottom and at the top. A long pin goes through all three. Look from the side: there is a gap behind the rail.").beam(15, [RAIL, 1.5, 2], [0, 0, Q], C.black, "rail");
    for (const y of [1.5, 15.5]) b.beam(1, [RAIL, y, 1], [0, 0, 0], C.black).longPin([RAIL, y, 1]);
    b.step("Rack", "Put this together in your hand: a long axle-pin in the 2nd hole from each end of the 13-hole beam, a bush on each, then the rack. Stand it on the table to the right of the rail, the beam level with the rail and the rack behind, its teeth in the gear. If they don't fit, turn the rotor a little. Hold it there until the next step.")
      .beam(13, [SIDE, LOW - 6, 2], [0, 0, Q], C.azure, "side").add("rack", [SIDE, LOW, 0], { rot: [0, 0, Math.PI], args: { n: 13 } }, "rack");
    for (const y of [LOW - 5, LOW + 5]) b.add("axlePin3", [SIDE, y, 1], { rot: [Math.PI, 0, 0] }).bush([SIDE, y, 1]);
    b.step("Close the sleeve", "Slide one grey H-frame in from the left, through the gap behind the rail. Put the 7-hole beam on the left of the rail and the other H-frame in front. Push four long pins through all three layers. Turn the rotor by hand: the carriage goes up and down, and you can't pull it off.")
      .add("hframe", [RAIL, LOW, 1], {}, "sleeveBack").beam(7, [RAIL - 1, LOW - 3, 2], [0, 0, Q], C.azure, "sleeveSide").add("hframe", [RAIL, LOW, 3], {}, "carriage");
    for (const x of [-1, 1]) for (const y of [-2, 2]) b.longPin([RAIL + x, LOW + y, 2]);
    return b.done("guide", "Linear guide", { pos: [11, 20, 29], target: [-1, 8.5, 0.5] });
  },
};
export default mechanism;
