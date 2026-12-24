import { expect, test } from "bun:test";
import { World } from "../sim/World";
import rickshaw from "./rickshaw";

const at = () => new World(rickshaw, rickshaw.steps.length - 1, { atStart: true });
const ride = (w: World, degrees: number) => { void w.hub.runForDegrees("A", degrees, 500); for (let i = 0; i < 600; i++) w.tick(1 / 60); };
const x = (w: World) => w.bodyMatrix(w.mech.root).elements[12] * 8;
/** The body a part of the wanted kind belongs to: the `n`th one on that side (z > 0 is right). */
const bodyAt = (w: World, want: (p: (typeof rickshaw.placements)[number]) => boolean) => {
  const i = rickshaw.placements.findIndex(want);
  return w.mech.bodyOf.get([...w.mech.bodyOf.keys()].find(k => k.startsWith(`${i}:`))!)!;
};
/** How far a body has turned about the axles, in degrees, from -180 to 180. Forwards is negative. */
const angle = (w: World, body: number) => { const e = w.bodyMatrix(body).elements; return (Math.atan2(e[1], e[0]) * 180) / Math.PI; };

test("one turn of the motor rolls it once round a wheel, straight ahead", () => {
  const w = at();
  ride(w, 360);
  expect(x(w)).toBeCloseTo(56 * Math.PI, 0);
  expect(w.bodyMatrix(w.mech.root).elements[14]).toBeCloseTo(0, 5);
  ride(w, -360);
  expect(x(w)).toBeCloseTo(0, 0);
});

test("the pedals turn with the wheels, the same way and as fast", () => {
  const w = at(), crank = bodyAt(w, p => p.part === "beam2" && p.pos[2] > 0), wheel = bodyAt(w, p => p.part === "wheel" && p.pos[2] > 0 && p.pos[0] === 0);
  for (const step of [90, 60, 130]) {
    ride(w, step);
    expect(Math.abs(angle(w, crank) - angle(w, wheel))).toBeLessThan(0.01);
  }
  expect(Math.abs(angle(w, crank))).toBeCloseTo(80, 0);
});

test("both legs go round without a stop, and a foot never leaves its pedal", () => {
  const w = at();
  for (let i = 0; i < 24; i++) { ride(w, 15); expect(w.solver.loopError()).toBeLessThan(0.02); }
  expect(w.hub.angles().A).toBeCloseTo(360, 0);
});

test("the goals tell a right trip from a wrong one", () => {
  const w = at(), [, , trip] = rickshaw.programs;
  expect(trip.check!(w)).toContain("0.0 cm");
  ride(w, 4 * 360);
  expect(trip.check!(w)).toContain("70.4 cm");
  ride(w, 360);
  expect(trip.check!(w)).toBeUndefined();
  expect(rickshaw.programs[0].check!(w)).toContain("The lights show nothing");
});
