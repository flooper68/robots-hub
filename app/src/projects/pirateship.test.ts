import { beforeAll, expect, test } from "bun:test";
import { Dynamics, loadRapier } from "../sim/dynamics";
import { World } from "../sim/World";
import ship from "./pirateship";

const step = ship.steps.length - 1, P = ship.placements;
let R: Awaited<ReturnType<typeof loadRapier>>;
beforeAll(async () => { R = await loadRapier(); });

/** Nudge the ship 5° to each side every `beat` ms, from nudge `against` on the other way round. How far does it swing after that? */
function rock(nudges: number, beat: number, { against = Infinity, hz = 60 } = {}) {
  const w = new World(ship, step, { atStart: true });
  w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, { freeRoot: true }));
  const heel = () => +ship.readouts!(w).find(r => r.label === "Ship")!.value.replace("°", "");
  let most = 0;
  for (let n = 0; n <= nudges;) {
    if (w.hub.time * 1000 >= n * beat) { void w.hub.runToRelativePosition("E", n === nudges ? 0 : (n % 2 ? -5 : 5) * (n >= against ? -1 : 1), 500, { acc: 5000, dec: 5000 }); n++; }
    w.frame(1 / hz);
  }
  for (const end = w.hub.time + 1.2; w.hub.time < end;) { w.frame(1 / hz); most = Math.max(most, Math.abs(heel())); }
  return most;
}

test("the ship hangs level and still until it is nudged", () => { expect(rock(0, 250)).toBeLessThan(2); });
test("nudges in step add up, on a slow screen and on a fast one", () => { for (const hz of [30, 144]) expect(rock(18, 250, { hz })).toBeGreaterThan(30); });
test("nudges out of step don't, whether they are too fast or too slow", () => { for (const beat of [190, 300]) expect(rock(18, beat)).toBeLessThan(15); });
test("nudges against the ship stop it", () => { expect(rock(10, 250)).toBeGreaterThan(20); expect(rock(18, 250, { against: 10 })).toBeLessThan(10); });
