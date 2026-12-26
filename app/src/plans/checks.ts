import { assemble, placementMatrix } from "../kinematics/assemble";
import { SPECS } from "../parts/specs";
import type { Placement } from "../projects/types";
import { countNames, inSets, nameOf, needsPort, PORTS, shapeKey } from "./parts";
import type { Plan } from "./plan";
import { joinsWith, mayTouch, overlap, overlapOf, solid, worldConns } from "./snap";

export interface Problem { id: string; text: string; /** indices into plan.parts */ parts: number[]; /** "note": it works on screen, but not with the two sets on the table */ level: "problem" | "note" }

const some = (names: string[]) => (names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0]);

/** Which parts share a connection. */
function touching(parts: Plan["parts"]): Map<number, Set<number>> {
  const all = worldConns(parts), out = new Map<number, Set<number>>();
  const add = (a: number, b: number) => (out.get(a) ?? out.set(a, new Set()).get(a)!).add(b);
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const a = all[i], b = all[j];
    if (a.part !== b.part && joinsWith(a.kind, b.kind) && overlapOf(a, b) >= 0.2) { add(a.part, b.part); add(b.part, a.part); }
  }
  return out;
}

/** What would stop this plan from being built or from moving as drawn. */
export function checkPlan(plan: Plan): Problem[] {
  const { parts } = plan, out: Problem[] = [];
  if (!parts.length) return out;
  const placed = parts as Placement[];
  const m = assemble(placed, p => SPECS[p.part]?.(p.args ?? {}), () => true);
  const name = (i: number) => nameOf(parts[i]);

  for (const f of m.faults) out.push(f.kind === "empty"
    ? { id: `empty:${f.parts}`, level: "problem", parts: f.parts, text: `${name(f.parts[0])} isn't in a hole.` }
    : { id: `unfit:${f.parts}`, level: "problem", parts: f.parts, text: `${name(f.parts[0])} is in a cross hole of ${name(f.parts[1])}. Only axles fit there.` });
  const lonely = new Set(m.faults.filter(f => f.kind === "empty").map(f => f.parts[0]));
  // loose bodies that hang together are one problem, not several
  const adrift = new Set(m.floating.flatMap(b => m.members.get(b) ?? []).filter(i => !lonely.has(i) && parts[i].part !== "ball")); // a ball is meant to be loose
  const links = touching(parts);
  while (adrift.size) {
    const mine: number[] = [], next = [adrift.values().next().value as number];
    while (next.length) {
      const i = next.pop()!;
      if (!adrift.delete(i)) continue;
      mine.push(i);
      next.push(...(links.get(i) ?? []));
    }
    mine.sort((a, b) => a - b);
    const what = some(countNames(mine.map(i => parts[i]))), many = mine.length > 1;
    out.push(mine.some(i => parts[i].loose)
      ? { id: `sits:${mine}`, level: "note", parts: mine, text: `${what} ${many ? "sit" : "sits"} loose on the rest.${plan.mech?.dynamic ? "" : ` Here ${many ? "they stay where they are" : "it stays where it is"}, because a robot of your own has no gravity.`}` }
      : { id: `loose:${mine}`, level: "problem", parts: mine, text: `${what} ${many ? "aren't" : "isn't"} joined to the rest.` });
  }

  const solids = parts.map(p => solid(p, placementMatrix(p as Placement)));
  for (let a = 0; a < parts.length; a++) for (let b = a + 1; b < parts.length; b++) {
    const A = solids[a], B = solids[b];
    if (A && B && !mayTouch(parts[a], parts[b]) && overlap(A, B)) out.push({ id: `overlap:${a}:${b}`, level: "problem", parts: [a, b], text: `${name(a)} and ${name(b)} are in the same place.` });
  }

  const hubs = parts.map((p, i) => (p.part === "hub" ? i : -1)).filter(i => i >= 0);
  const plugged = parts.map((p, i) => ({ p, i })).filter(x => needsPort(x.p.part));
  if (plugged.length && !hubs.length && !plan.mech) out.push({ id: "hub", level: "problem", parts: plugged.map(x => x.i), text: "There is no hub to plug the motors and sensors into." });
  for (const x of plugged) if (!x.p.args?.port) out.push({ id: `port:${x.i}`, level: "problem", parts: [x.i], text: `${name(x.i)} has no port.` });
  for (const port of PORTS) {
    const on = plugged.filter(x => x.p.args?.port === port).map(x => x.i);
    if (on.length > 1) out.push({ id: `twice:${port}`, level: "problem", parts: on, text: `Port ${port} is used ${on.length} times.` });
  }

  const byShape = new Map<string, number[]>();
  parts.forEach((p, i) => { if (p.part !== "cable") byShape.set(shapeKey(p), [...(byShape.get(shapeKey(p)) ?? []), i]); });
  const four = parts.flatMap((p, i) => (p.part === "beam" && p.args?.n === 4 ? [i] : []));
  if (four.length) out.push({ id: "beam4", level: "note", parts: four, text: "The two sets have no beam with 4 holes." });
  for (const [key, list] of byShape) {
    const have = inSets(parts[list[0]]);
    if (have !== null && list.length > have) out.push({ id: `kit:${key}`, level: "note", parts: list, text: `Uses ${list.length} × ${name(list[0]).replace(/ \(.*\)$/, "")}. The two sets have ${have}.` });
  }
  return out;
}
