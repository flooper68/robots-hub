import { PLASTIC as C } from "../../parts/materials";
import type { World } from "../../sim/World";
import { grams } from "../../verify/weights";
import { Build, meet, Q, turn, Y0, type Model, type XY } from "../build";
import { handA, MOTOR, motor, pointAt, r0, r1, run, type Mechanism } from "../mech/kit";

/** The pivot is at (X, Y0). The beam hangs one hole below it, and the load hangs from the beam LOAD holes to the left. */
const X = 3, ROW = Y0 - 1, LOAD = 2;
/** How far right of the pivot the slider has to be for a level beam, in holes: the load is 15.5 g, the slider 6.7 g, and the pin, the spacer and half of the rod in its middle 1.19 g. */
const S = (15.5 * LOAD) / (6.7 + 1.19);
const ROD: XY = [X + S, ROW], [PX, PY] = meet([X, Y0], 1, ROD, 4, 1);

const LOADS = ["load", "load2", "load3", "loadAxle", "strap", "strap2", "loadPin"], SLIDER = ["slider", "back", "high", "low", "p0", "p1", "p2", "p3", "p4", "p5", "rodPin", "spacer"];
const weight = (m: Model, tags: string[]) => tags.reduce((g, t) => g + grams(m.project.placements[m.tags[t]]), 0);
/** How far from the pivot a part sits, along the beam, in mm. */
const out = (w: World, m: Model, tag: string) => { const o = pointAt(w, m, "beam", [7, 0, 0]), e = pointAt(w, m, "beam", [14, 0, 0]).sub(o).normalize(); return Math.abs(pointAt(w, m, tag, [0, 0, 0]).sub(o).dot(e)) * 8; };
/** How far the beam's right end is down, in degrees. */
const tilt = (w: World, m: Model) => { const a = pointAt(w, m, "beam", [0, 0, 0]), b = pointAt(w, m, "beam", [14, 0, 0]); return (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI; };

/** Every program ends where it started: with the slider where the beam is level, give or take its last small swings. */
const level = (w: World, m: Model) => { const t = tilt(w, m); return Math.abs(t) < 1 ? undefined : `the beam ends ${r1(t)}° off level`; };
const go = (deg: number) => `await motor.run_for_degrees(port.A, ${deg}, 60, acceleration=60, deceleration=60)\n`;

const mechanism: Mechanism = {
  id: "balance", name: "Balance", cat: "Linkages", engine: "dynamic",
  oneLiner: "A light weight far out holds up a heavier one closer in.",
  how: [
    "Each side turns the beam with its weight times its distance from the pivot. When the two results are equal, the beam stays level.",
    "The load is about twice as heavy as the slider, so the slider has to sit about twice as far out. The motor moves it: further out the right side sinks, further in the left side does.",
    "The pivot is above the beam. When one side sinks, the whole beam swings out towards the other side, and its weight pulls it back. So it stops at an angle and doesn't tip right over.",
  ],
  formula: "15.5 g × 16 mm = 7.9 g × 31.4 mm = 248",
  tryThis: "On the one you build, pull off the front and back wheels, so that the load weighs half as much: 7.5 g. Then hang it twice as far out, in the fourth hole left of the middle: 7.5 × 32 = 240, nearly the 248 from before. The beam stays almost level, and the slider hasn't moved.",
  note: "On screen the pivot and the slider have no friction. The real ones do, and the beam can stop a few degrees off the right angle: tap the table gently and it finds it. The weights are about right, not measured, so on the real one the slider may balance a few millimetres from here.",
  combines: ["lever", "crank"],
  hand: handA(-50, 50, "Motor A (slider)"),
  free: ["load", "strap"],
  programs: [
    { title: "Further out", desc: "The slider goes from 31 mm out to 37 mm. The right side sinks by about 9° and stays there. Then the slider goes back, and the beam is level again.", code: run(`# acceleration and deceleration: 60 is a gentle start and stop, so that the beam hardly swings\n${go(50)}await runloop.sleep_ms(2500)\n${go(-50)}await runloop.sleep_ms(1500)`), check: level },
    { title: "Further in", desc: "The slider moves in to 26 mm. It weighs the same as before, but now it counts for less, and the load sinks. Then back to level.", code: run(`${go(-50)}await runloop.sleep_ms(2500)\n${go(50)}await runloop.sleep_ms(1500)`), check: level },
    { title: "Step by step", desc: "From all the way in to all the way out in four steps. Each one moves the slider about 3 mm and tips the beam by 4 or 5°. It is level at one place only, the third of the five. Then back there.", code: run(`${go(-50)}await runloop.sleep_ms(1000)\nfor step in range(4):\n    await motor.run_for_degrees(port.A, 25, 40)\n    await runloop.sleep_ms(1000)\n${go(-50)}await runloop.sleep_ms(1500)`), check: level },
  ],
  readouts: (w, m) => {
    const lg = weight(m, LOADS), l = out(w, m, "loadPin"), sg = weight(m, SLIDER) + weight(m, ["rod"]) / 2, s = out(w, m, "rodPin"), t = tilt(w, m);
    return [{ k: "Load", v: `${r1(lg)} g × ${r0(l)} mm = ${r0(lg * l)}`, c: "ink" }, { k: "Slider", v: `${r1(sg)} g × ${r1(s)} mm = ${r0(sg * s)}`, c: "in" }, { k: "Beam", v: Math.abs(t) < 0.5 ? "level" : `${r1(Math.abs(t))}° down on the ${t > 0 ? "right" : "left"}`, c: "out" }, { k: "Motor A", v: `${r0(motor(w))}°`, c: "in" }];
  },
  anatomy: [
    { ...MOTOR, job: "Turns the crank, and so sets where the slider is. It doesn't hold the beam: the beam hangs on the motor's axle and can turn on it." },
    { tag: "yoke", name: "Pivot", job: "Two T-beams hang on the axle by the middle holes of their stems and carry the beam 8 mm below it." },
    { tag: "beam", name: "Beam", job: "15 holes, held in the middle. Its two arms weigh the same, so they cancel out." },
    { tag: "load", name: "Load", job: "Three small wheels on an axle, hung from the beam by two Beam 5s, 15.5 g together. It pulls straight down on its hole, 2 holes from the middle: 16 mm.", whole: true },
    { tag: "slider", name: "Slider", job: "Two T-beams and two Beam 5s round the beam, free to slide along it. The 7.9 g count the end of the rod that rests on it. Its distance is where the rod's pin is.", whole: true },
    { tag: "rod", name: "Crank and rod", job: "The crank, the Beam 2 on the motor's axle, pushes the slider out and pulls it in with this rod." },
    { tag: "frame", name: "Frame", job: "Holds the motor up and the axle straight.", whole: true },
  ],
  uses: {
    examples: [["Beam scales", "At some doctors' you stand on a plate and somebody slides weights along a beam until it is level. Where they stop tells how heavy you are."], ["Tower cranes", "Heavy blocks on the short arm help to balance the load on the long one. The further out the load hangs, the less the crane may lift."], ["Seesaws", "The heavier child sits closer to the middle."]],
    history: "The Romans weighed goods with a steelyard: the goods hung from the short arm of a beam, and a weight slid along the long arm until the beam was level. Marks on the long arm gave the weight.",
  },
  build: () => {
    const b = new Build().frame(X, 7, X + 1), s = X + S, l = X - LOAD;
    b.step("Pivot", "Push the axle through the middle hole of the azure beam into the motor. Hang two T-beams on it by the middle hole of their stems, crossbar down, with a gap of one hole between them. Both should swing freely.").driveAxle(X, 4).add("tbeam", [X, ROW, 1], { rot: [0, 0, Q] }).add("tbeam", [X, ROW, 3], { rot: [0, 0, Q] }, "yoke");
    // (the slider's beams come before the long one, so that the slide is found from two different lines and can't turn about the beam)
    b.step("Beam and slider", "Make the slider first, in two halves that are the same: lay a Beam 5 along the crossbar of a T-beam and pin them together either side of the middle. Turn one half over, so that each stem ends on the middle of the other half's beam, and push a long pin through each of the two middles. That leaves a slot one hole high: push the 15-hole beam through it. The slider should run along it easily. Now hold the beam between the two hanging T-beams, slider on the right, and pin all three together with two long pins, in the holes next to the beam's middle hole.")
      .beam(5, [s - 2, ROW + 1, 2], [0, 0, 0], C.magenta, "high").beam(5, [s - 2, ROW - 1, 2], [0, 0, 0], C.magenta, "low")
      .add("tbeam", [s, ROW - 1, 1], { rot: [0, 0, Q] }, "back").add("tbeam", [s, ROW + 1, 3], { rot: [0, 0, -Q] }, "slider")
      .add("longPin", [s, ROW + 1, 2], {}, "p0").add("longPin", [s, ROW - 1, 2], {}, "p1");
    [[-1, 1, 2.5], [1, 1, 2.5], [-1, -1, 1.5], [1, -1, 1.5]].forEach(([x, y, z], k) => b.add("pin", [s + x, ROW + y, z], {}, "p" + (k + 2)));
    b.beam(15, [X - 7, ROW, 2], [0, 0, 0], C.black, "beam");
    for (const x of [-1, 1]) b.longPin([X + x, ROW, 2]);
    b.step("Load", "Put a wheel between the lowest holes of two Beam 5s, push the axle through all three, and add a wheel on each end. Hang the load from the sixth hole of the long beam, counted from the left, with a smooth long pin: one Beam 5 in front of the beam, one behind. Keep a hand on the slider, because nothing holds it on the beam yet. Move it in and out and find where the beam is level: more than twice as far from the middle as the load.")
      .beam(5, [l, ROW, 1], [0, 0, -Q], C.magenta, "strap2").beam(5, [l, ROW, 3], [0, 0, -Q], C.magenta, "strap").add("longPin", [l, ROW, 2], {}, "loadPin")
      .add("axle", [l, ROW - 4, 2], { args: { length: 5 } }, "loadAxle");
    for (const [k, z] of [4, 2, 0].entries()) b.add("wheel", [l, ROW - 4, z], { args: { d: 24, w: 7 } }, "load" + (k ? k + 1 : ""));
    b.step("Crank and rod", "Push the cross hole of the Beam 2 onto the end of the axle: that is the crank. Pin the rod to its other hole with the smooth pin. Put the smooth long pin through the rod's far end and the one-hole spacer into the middle hole of the slider's front T-beam. Then turn the crank by hand, up and a little to the right, until the beam is level. The rod adds a little weight, so the slider now sits a little further in. The programs start from here.")
      .add("beam2", [X, Y0, 4], { rot: turn(Math.atan2(PY - Y0, PX - X)) }, "crank").pin([PX, PY, 4.5])
      .bar(5, [PX, PY], ROD, 5, C.magenta, "rod").beam(1, [...ROD, 4], [0, 0, 0], C.black, "spacer").add("longPin", [...ROD, 4], {}, "rodPin");
    return b.done("balance", "Balance", { pos: [9, 12, 29], target: [3, 5.5, 1] });
  },
};
export default mechanism;
