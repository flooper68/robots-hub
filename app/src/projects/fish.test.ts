import { expect, test } from "bun:test";
import { World } from "../sim/World";
import fish from "./fish";

const STEP = 10, PLACES = ["First link", "Second link", "Third link", "End of the tail"];
/** How far the end of each link and the end of the tail are to the side, every 10° of one turn of the motor. */
function oneTurn(way: 1 | -1) {
  const w = new World(fish, fish.steps.length - 2), at: number[][] = PLACES.map(() => []);
  for (let a = 0; a < 360; a += STEP) {
    const now = fish.readouts!(w);
    PLACES.forEach((p, i) => at[i].push(parseFloat(now.find(r => r.label === p)!.value)));
    void w.hub.runForDegrees("A", way * STEP, 300);
    for (let i = 0; i < 12; i++) w.tick(1 / 60);
  }
  return at;
}
/** The angle of the motor at which it is furthest towards you, from the whole turn and not from one place. */
const top = (v: number[]) => { let s = 0, c = 0; v.forEach((x, i) => { const a = (i * STEP * Math.PI) / 180; s += x * Math.sin(a); c += x * Math.cos(a); }); return (Math.atan2(s, c) * 180) / Math.PI; };
const later = (a: number[], b: number[]) => (top(b) - top(a) + 720) % 360;
const swing = (v: number[]) => Math.max(...v) - Math.min(...v);

test("the wave runs from the head to the tail, a quarter turn from link to link", () => {
  const [a, b, c, end] = oneTurn(1);
  for (const lag of [later(a, b), later(b, c)]) expect(Math.abs(lag - 90)).toBeLessThan(12);
  // the crank is 1 hole long, 8 mm: the end of each link goes about 16 mm to and fro, and the end of the tail further
  for (const v of [a, b, c]) expect(Math.abs(swing(v) - 16)).toBeLessThan(2);
  expect(swing(end)).toBeGreaterThan(20);
});

test("with the motor the other way round the wave runs from the tail to the head", () => {
  const [a, b, c] = oneTurn(-1);
  for (const lag of [later(b, a), later(c, b)]) expect(Math.abs(lag - 90)).toBeLessThan(12);
});
