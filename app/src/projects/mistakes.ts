import type { ProgramDef } from "./types";

type Broken = Pick<ProgramDef, "code" | "mistakes">;

/** A program's code with its mistakes mended: all of them, or only those `which` picks. */
export function mended({ code, mistakes = [] }: Broken, which: (k: number) => boolean = () => true) {
  return mistakes.reduce((c, m, k) => (which(k) ? c.replace(m.wrong, () => m.right) : c), code);
}

/**
 * Is a program that is broken on purpose broken the way it says? With all its mistakes mended it reaches its goal, and
 * with any one of them left in it doesn't. `run` runs code from the start and says what is missing, or nothing.
 */
export async function tryMistakes(p: Broken, run: (code: string) => Promise<string | undefined>) {
  const all = p.mistakes ?? [], out: { text: string; bad: boolean }[] = [];
  all.forEach((m, k) => { const n = p.code.split(m.wrong).length - 1; if (n !== 1) out.push({ text: `mistake ${k + 1}: "${m.wrong}" is in the code ${n} times, not once.`, bad: true }); });
  if (out.length) return out;
  const left = await run(mended(p));
  out.push({ text: `all mended: ${left ?? "reaches its goal"}`, bad: left !== undefined });
  for (let k = 0; k < all.length; k++) {
    const missed = await run(mended(p, j => j !== k));
    out.push({ text: `only mistake ${k + 1} left: ${missed ?? "it reaches its goal, so that is no mistake"}`, bad: missed === undefined });
  }
  return out;
}
