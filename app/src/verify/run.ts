import type { Dynamics } from "../sim/dynamics";
import { runProgram } from "../sim/python";
import type { World } from "../sim/World";

/** What happened when a program ran to its end (or for as long as it was given). */
export interface Ran { seconds: number; finished: boolean; error?: string; printed: string[]; samples: { t: number; v: string }[] }

/** Run a hub program on a model without a screen, in the simulation's own time. */
export async function runHeadless(w: World, code: string, read: () => string, limit = 40): Promise<Ran> {
  const printed: string[] = [], samples: { t: number; v: string }[] = [];
  let finished = false, error: string | undefined;
  const h = await runProgram(code, w.hub, s => printed.push(s));
  h.done.then(() => { finished = true; }, e => { finished = true; error = String((e as Error).message ?? e); });
  const rest = () => new Promise<void>(r => setTimeout(r, 0));
  for (let k = 0; k < 20 && !finished; k++) await rest();
  const t0 = w.hub.time, every = 0.5;
  let next = 0, woke = w.hub.woke;
  while (!finished && w.hub.time - t0 < limit) {
    if (w.hub.time - t0 >= next) { samples.push({ t: next, v: read() }); next += every; }
    w.tick(1 / 60);
    // Python only has something to do when what it waits for has happened
    if (w.hub.woke !== woke) { woke = w.hub.woke; await rest(); await rest(); await rest(); }
  }
  const seconds = w.hub.time - t0;
  if (!finished) { h.stop(); for (let k = 0; k < 20 && !finished; k++) await rest(); finished = false; }
  samples.push({ t: seconds, v: read() });
  return { seconds, finished, error, printed, samples };
}
export type { Dynamics };
