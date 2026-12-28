// Can this model be built, does it stand, and does it work?  Needs no browser.
//   bun scripts/verify.ts <id | path/to/file.ts> …   one or more mechanisms or robots, in full
//   bun scripts/verify.ts --all [--errors]           every one, one line each
//   --no-run   leave out the programs (faster)     -v   every body, joint and sample
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { loadPyodide } from "../public/pyodide/pyodide.mjs";
import type { Mechanism } from "../src/library/mech/kit";
import { nameOf } from "../src/plans/parts";
import { SPECS } from "../src/parts/specs";
import { tryMistakes } from "../src/projects/mistakes";
import type { Project } from "../src/projects/types";
import { Dynamics, loadRapier, robotOptions } from "../src/sim/dynamics";
import { usePython } from "../src/sim/python";
import { sameChances } from "../src/sim/die";
import { World } from "../src/sim/World";
import { strict, type Finding } from "../src/verify/strict";
import { runHeadless } from "../src/verify/run";
import { grams } from "../src/verify/weights";

const args = process.argv.slice(2), flag = (f: string) => args.includes(f), all = flag("--all"), v = flag("-v"), root = new URL("../", import.meta.url).pathname;
let names = args.filter(a => !a.startsWith("-"));
const lib = (id: string) => `${root}src/library/mechanisms/${id}.ts`, robot = (id: string) => `${root}src/projects/${id}.ts`;
if (all) { const { MECHANISMS } = await import("../src/library/mechanisms/all"), { PROJECTS } = await import("../src/projects"); names = [...MECHANISMS.map(m => lib(m.id)), ...PROJECTS.map(p => robot(p.id))]; }
const part = args.find(a => /^--part=\d+\/\d+$/.test(a))?.slice(7).split("/").map(Number); // --part=2/6: every sixth, for running side by side
if (part) names = names.filter((_, k) => k % part[1] === part[0] - 1);
const python = flag("--no-run") ? null : await loadPyodide({ indexURL: `${root}public/pyodide/` }); if (python) usePython(python);
const R = await loadRapier();
let bad = 0;

for (const n of names) {
  const file = [n, resolve(n), lib(n), robot(n)].find(f => f.endsWith(".ts") && existsSync(f));
  if (!file) { console.log(`${n}: no such mechanism or robot`); bad++; continue; }
  const mod = await import(resolve(file)), def = mod.default ?? Object.values(mod).find(x => x && typeof x === "object" && "placements" in (x as object)), out: string[] = [], findings: Finding[] = [];
  try {
    const mech = "build" in def ? (def as Mechanism) : null, t0 = performance.now(), model = mech?.build(), project = (model?.project ?? def) as Project, P = project.placements;
    const step = model?.step ?? (project.steps.findIndex(s => s.program) > 0 ? project.steps.findIndex(s => s.program) - 1 : project.steps.length - 1), dynamic = (mech?.engine ?? project.engine) === "dynamic";
    const { dynOptions } = await import("../src/library/mech/kit");
    const sweeps = mech ? [mech.hand, ...project.controls.filter(c => c.port !== mech.hand.port && P.some(p => p.args?.port === c.port))] : project.controls.filter(c => P.some(p => p.args?.port === c.port));
    findings.push(...strict(P.filter(p => p.step <= step || p.prop), { sweeps, dynamic, robot: !mech, free: mech ? (mech.free ?? []).map(t => model!.tags[t]) : project.free, still: mech ? undefined : project.still, loose: mech ? undefined : project.loose }));
    // the other shapes of a robot with a choice: can they be built?
    for (const { name, project: s } of mech ? [] : project.shapes?.list.slice(1) ?? []) for (const f of strict(s.placements.filter(p => p.step <= step || p.prop), { sweeps, dynamic, robot: true, free: s.free, still: s.still, loose: s.loose })) findings.push({ ...f, text: `${name}: ${f.text}` });
    const make = (solid = false) => { // the sweep above has already looked for collisions
      const w = new World(project, step, { atStart: !mech, solid }); if (w.die) w.die.chance = sameChances();
      if (dynamic) w.useDynamics(new Dynamics(R, w.mech, P, i => P[i].step <= step, mech ? dynOptions(mech, model!) : robotOptions(project)));
      return w;
    };
    const read = (w: World) => (mech ? mech.readouts(w, model!).map(r => `${r.k} ${r.v}`).join(" · ") : robotLine(w));
    const w = make(), mine = P.filter(p => !p.prop && p.part !== "cable");
    out.push(`${mine.length} parts, ${Math.round(mine.reduce((s, p) => s + grams(p), 0))} g, ${w.mech.bodies.length} bodies, ${w.mech.joints.length} joints, ${w.mech.loops.length} loops, ${w.mech.couplings.length / 2} meshes, ${project.steps.length - 1} steps${dynamic ? ", moved by gravity and contact" : ""}`);
    if (mech) for (const [t, i] of Object.entries(model!.tags)) if (!P[i]) findings.push({ rule: "tag", level: "error", text: `Tag ${t} points at no part.`, parts: [] });
    for (const x of mech?.anatomy ?? []) if (model!.tags[x.tag] === undefined) findings.push({ rule: "tag", level: "error", text: `Anatomy names "${x.tag}", which isn't a tag.`, parts: [] });
    for (const x of mech?.trace ?? []) if (model!.tags[x.tag] === undefined) findings.push({ rule: "tag", level: "error", text: `A traced point names "${x.tag}", which isn't a tag.`, parts: [] });
    if (v) {
      const name = (b: number) => (w.mech.members.get(b) ?? []).slice(0, 5).map(i => `#${i} ${nameOf(P[i])}`).join(", ");
      P.forEach((p, i) => out.push(`  #${i} ${nameOf(p)} at ${p.pos.map(x => +x.toFixed(2))}${p.rot ? ` turned ${p.rot.map(x => Math.round((x * 180) / Math.PI))}` : ""}${p.prop ? " (scenery)" : ""}`));
      for (const j of w.mech.joints) out.push(`  ${j.type}${j.weak ? " (side by side)" : ""}: ${name(j.parent)}  →  ${name(j.child)}`);
      for (const l of w.mech.loops) out.push(`  loop, ${l.type}: ${name(l.a)}  ↔  ${name(l.b)}`);
      const drawn = P.filter(p => !p.prop && !SPECS[p.part]).map(p => p.part); if (drawn.length) out.push(`  no connectors: ${[...new Set(drawn)].join(", ")}`);
    }
    // by hand, across its range
    if (mech) {
      const { port, min, max } = mech.hand, lo = Math.max(min, -720), hi = Math.min(max, 720);
      out.push("By hand:"); let back = false;
      for (const a of [...new Set([0, hi / 4, hi / 2, hi, 0, lo / 4, lo / 2, lo].map(Math.round))]) {
        if (dynamic && a < 0 && !back) { back = true; w.resetToBuilt(); } // a ball that has left comes back for the other half
        if (dynamic) { const from = w.hub.angles()[port] ?? 0; for (let k = 1; k <= 60; k++) { w.setMotor(port, from + ((a - from) * k) / 60); w.tick(1 / 60); } for (let k = 0; k < 20; k++) w.tick(1 / 60); }
        else if (!w.turnTo(port, a)) findings.push({ rule: "stuck", level: "warn", text: `By hand, motor ${port} doesn't get to ${a}°.`, parts: [] });
        out.push(`  ${port} = ${a}°: ${read(w)}`);
      }
      if (out.some(l => /NaN|undefined|Infinity/.test(l))) findings.push({ rule: "numbers", level: "error", text: "A live number isn't a number.", parts: [] });
    }
    w.useDynamics(null);
    if (python) for (const pr of mech?.programs ?? project.programs) {
      const pw = make(!dynamic); if (mech) pw.resetToBuilt(); else pw.resetToStart();
      const r = await runHeadless(pw, pr.code, () => read(pw), 60, "mistakes" in pr && !!pr.mistakes);
      out.push(`Program "${pr.title}": ${r.error ? "FAILED" : r.finished ? `${r.seconds.toFixed(1)} s` : "still running after 60 s"}`);
      if (r.error) findings.push({ rule: "program", level: "error", text: `"${pr.title}" fails: ${r.error}`, parts: [] });
      const goal = "check" in pr ? (pr as { check?: (w: World, m: Model) => string | undefined }).check : undefined, missed = goal && r.finished && goal(pw, model!), broken = "mistakes" in pr && !!pr.mistakes;
      if (goal) { out.push(`  goal: ${missed || (r.finished ? "reached" : "not reached in time")}`); if (!broken && (missed || !r.finished)) findings.push({ rule: "goal", level: "error", text: `"${pr.title}" doesn't reach its goal: ${missed || "it is still running after 60 s"}`, parts: [] }); }
      if ("mistakes" in pr && pr.mistakes) for (const { text, bad } of await tryMistakes(pr, async code => { const w = make(!dynamic); w.resetToStart(); const r = await runHeadless(w, code, () => "", 60), missed = r.error ?? (r.finished ? pr.check!(w) : "It is still running after 60 s."); w.useDynamics(null); return missed; })) {
        out.push(`  ${text}`); if (bad) findings.push({ rule: "mistakes", level: "error", text: `"${pr.title}": ${text}`, parts: [] });
      }
      if (!r.finished && mech) findings.push({ rule: "program", level: "warn", text: `"${pr.title}" doesn't end.`, parts: [] });
      const few = v ? r.samples : r.samples.filter((_, k) => k % Math.max(1, Math.ceil(r.samples.length / 6)) === 0 || k === r.samples.length - 1);
      few.forEach(s => out.push(`  ${s.t.toFixed(1)} s  ${s.v}`)); r.printed.slice(0, 12).forEach(s => out.push(`  prints: ${s}`)); if (r.printed.length > 12) out.push(`  … and ${r.printed.length - 12} more lines`);
      pw.useDynamics(null);
    }
    out.push(`(${Math.round(performance.now() - t0)} ms)`);
  } catch (e) { findings.push({ rule: "build", level: "error", text: `It can't be made: ${(e as Error).stack?.split("\n").slice(0, 4).join(" | ")}`, parts: [] }); }
  const errors = findings.filter(f => f.level === "error"), warns = findings.filter(f => f.level === "warn");
  if (errors.length) bad++;
  if (all) { if (errors.length || !flag("--errors")) console.log(`${(def?.id ?? n).padEnd(14)} ${errors.length ? `✗ ${errors.length}  ${[...new Set(errors.map(f => f.rule))].join(", ")}` : "✓"}${warns.length ? `   (${warns.length} notes: ${[...new Set(warns.map(f => f.rule))].join(", ")})` : ""}`); continue; }
  console.log(`\n=== ${def?.id ?? n}: ${def?.name ?? ""}\n${out.join("\n")}`);
  for (const f of [...errors, ...warns]) console.log(`${f.level === "error" ? "✗ ERROR" : "· note "} [${f.rule}] ${f.text}`);
  if (!findings.length) console.log("✓ nothing wrong found");
}
if (all) console.log(`${names.length - bad} of ${names.length} pass`);
process.exit(bad ? 1 : 0);

function robotLine(w: World) {
  const m = w.bodyMatrix(w.mech.root).elements, yaw = Math.round((Math.atan2(-m[2], m[0]) * 180) / Math.PI);
  const p = w.payloadBox.isEmpty() ? null : w.payloadState();
  return `robot at x ${Math.round(m[12] * 8)}, z ${Math.round(m[14] * 8)} mm, turned ${yaw}° · ${w.readouts().map(r => `${r.label} ${r.value}`).join(" · ")}${p ? ` · load moved ${Math.round(p.moved)} mm, ${Math.round(p.height)} mm up${p.carried ? ", carried" : ""}` : ""}${w.hub.matrix ? ` · shows "${w.hub.matrix}"` : ""}`;
}
