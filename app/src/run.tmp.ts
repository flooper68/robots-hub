import { Dynamics, loadRapier, robotOptions } from "./sim/dynamics"; import { usePython } from "./sim/python"; import { World } from "./sim/World"; import { runHeadless } from "./verify/run"; import first from "./projects/hopper";
const R = await loadRapier(); const { loadPyodide } = await import("../public/pyodide/pyodide.mjs" as string);
usePython(await loadPyodide({ indexURL: new URL("../public/pyodide/", import.meta.url).pathname }));
const [ks, shapes, hz = "60", ...sw] = process.argv.slice(2);
for (const k of ks.split(",")) for (const sh of shapes.split(",")) for (const h of hz.split(",")) {
  const robot = first.shapes!.list[+sh].project, P = robot.placements, step = robot.steps.length - 1;
  const w = new World(robot, step, { atStart: true }); w.useDynamics(new Dynamics(R, w.mech, P, () => true, robotOptions(robot)));
  const frame = w.frame.bind(w); let t = 0, up = 1, last = 0, lo = 0, hi = 0; const L: string[] = []; w.frame = (dt: number) => { frame(dt === 0 ? 0 : 1 / +h); t += dt ? 1 / +h : 0; const e = w.bodyMatrix(w.mech.root).elements, n = Math.asin(e[1]) * 57.3; lo = Math.min(lo, n); hi = Math.max(hi, n); up = Math.min(up, e[5]); if (process.env.LOG && t - last > +process.env.LOG) { last = t; L.push([t, e[12] * 8, e[14] * 8, Math.atan2(-e[2], e[0]) * 57.3, n, w.hub.angles().B].map(v => (+v).toFixed(0)).join("\t")); } };
  let code = robot.programs[+k].code; for (let i = 0; i < sw.length; i += 2) { if (!code.includes(sw[i])) throw Error("no " + sw[i]); code = code.replace(sw[i], sw[i + 1]); }
  const r = await runHeadless(w, code, () => "", 60), e = w.bodyMatrix(w.mech.root).elements; if (process.env.LOG) console.log(L.join("\n"));
  console.log(`p${+k + 1} ${robot === first ? "" : first.shapes!.list[+sh].name} ${h} Hz`, r.error ?? "", r.finished ? "" : "NOT FINISHED", "t", t.toFixed(1), "x", (e[12] * 8).toFixed(0), "z", (e[14] * 8).toFixed(0), "yaw", (Math.atan2(-e[2], e[0]) * 57.3).toFixed(0), "up", up.toFixed(2), "pitch", lo.toFixed(0), hi.toFixed(0), "track", w.track!.time?.toFixed(2), "->", robot.programs[+k].check?.(w, {} as any) ?? "ok", r.printed.join(" | "));
}
