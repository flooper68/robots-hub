import * as THREE from "three";
import type { World } from "../../sim/World";
import type { Model } from "../build";
import type { DynOptions } from "../../sim/dynamics";

/** What every mechanism in the library is: a working model, a little explanation, programs and live numbers. */
export type Cat = "Gears" | "Lift & slide" | "Linkages" | "Walk & drive" | "Turn & time" | "Robot tools";
export const CATS: Cat[] = ["Gears", "Lift & slide", "Linkages", "Walk & drive", "Turn & time", "Robot tools"];
export const CAT_COLOR: Record<Cat, string> = {
  Gears: "#12866F", "Lift & slide": "#C2610C", Linkages: "#7C3AA8", "Walk & drive": "#2569C2", "Turn & time": "#B98A12", "Robot tools": "#B42318",
};

export interface Readout { k: string; v: string; c: "in" | "out" | "ink" | "warn" }
export interface MechProgram { title: string; desc: string; code: string; /** Looks at the model when the program ends, and says what went wrong if its goal wasn't reached. For the check, not the page. */ check?: (w: World, m: Model) => string | undefined; /** Set on your own mechanisms, whose programs can be removed: edited code is kept under it. */ id?: string }
export interface PieceDef { tag: string; name: string; job: string; whole?: boolean; port?: string; device?: string }

export interface Mechanism {
  id: string;
  name: string;
  cat: Cat;
  /** One sentence: what it does. */
  oneLiner: string;
  /** Up to three short points: how it works. */
  how: string[];
  formula: string;
  /** One thing to change and watch. */
  tryThis: string;
  /** "kinematic": moved exactly by its joints; "dynamic": gravity, springs and contact too. */
  engine?: "kinematic" | "dynamic";
  /** Where this model differs from the real thing, honestly. */
  note?: string;
  inForklift?: { title: string; note: string; href: string };
  combines?: string[];
  hand: { port: string; label: string; min: number; max: number };
  programs: MechProgram[];
  readouts: (w: World, m: Model) => Readout[];
  anatomy?: PieceDef[];
  /** For engine "dynamic": which tagged parts touch each other, a free-standing root, clutch gears, scenery. */
  dynamics?: { contact?: string[]; freeRoot?: boolean; clutch?: string[]; scenery?: DynOptions["scenery"] };
  /** Tagged parts that are meant to be moved by hand, or to hang by their own weight. */
  free?: string[];
  /** Points to draw the path of as the model moves: a hole of a tagged part. */
  trace?: { tag: string; hole: [number, number, number] }[];
  /** Where it turns up in real machines, and a little of its history. */
  uses?: { examples: [string, string][]; history?: string };
  build: () => Model;
}

// --- reading a model -----------------------------------------------------------------
export const deg = (rad: number) => (rad * 180) / Math.PI;
export const bodyOf = (w: World, m: Model, tag: string) => {
  const i = m.tags[tag];
  if (i === undefined) return undefined;
  const p = m.project.placements[i];
  return w.mech.bodyOf.get(`${i}:${p.part === "motorL" || p.part === "motorM" ? "rotor" : "main"}`);
};
/** Turn of a tagged part about its own axle, in degrees. */
export const turnOf = (w: World, m: Model, tag: string) => { const b = bodyOf(w, m, tag); return b === undefined ? 0 : deg(w.solver.value.get(b) ?? 0); };
/** Slide of a tagged part along its guide, in mm. */
export const slideOf = (w: World, m: Model, tag: string) => { const b = bodyOf(w, m, tag); return b === undefined ? 0 : (w.solver.value.get(b) ?? 0) * 8; };
/** Where a point fixed to a tagged part (in that part's own holes) is now, in the frame's plane (studs). */
export function pointOf(w: World, m: Model, tag: string, p: [number, number, number]) {
  const v = pointAt(w, m, tag, p);
  return [v.x, v.y];
}
/** The same, in 3D. */
export function pointAt(w: World, m: Model, tag: string, p: [number, number, number]) {
  const i = m.tags[tag];
  const pl = i === undefined ? undefined : m.project.placements[i];
  const v = new THREE.Vector3(...p);
  if (pl) v.applyEuler(new THREE.Euler(...(pl.rot ?? [0, 0, 0]))).add(new THREE.Vector3(...pl.pos));
  const b = bodyOf(w, m, tag);
  if (b !== undefined) v.applyMatrix4(w.bodyMatrix(b));
  return v;
}
export const motor = (w: World, port = "A") => w.hub.angles()[port] ?? 0;
export const r0 = (n: number) => String(Math.round(n) || 0);
export const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
export const mod360 = (a: number) => ((a % 360) + 360) % 360;
export const way = (a: number, b: number) => (Math.abs(a) < 0.5 || Math.abs(b) < 0.5 ? "" : Math.sign(a) === Math.sign(b) ? " · same way" : " · other way");

// --- program templates -----------------------------------------------------------------
export const PRELUDE = "from hub import port\nimport motor, runloop\n\n";
export const DRIVE = "from hub import port\nimport motor_pair, runloop\n\nmotor_pair.pair(motor_pair.PAIR_1, port.A, port.B)\n\n";
export const run = (body: string, prelude = PRELUDE) => `${prelude}async def main():\n${body.trim().split("\n").map(l => "    " + l).join("\n")}\n\nrunloop.run(main())\n`;
/** The two programs nearly every motor-driven mechanism wants. */
export const turnBy = (deg: number, speed = 180, title = "One turn", desc = `Turn the motor ${deg}° and watch.`): MechProgram =>
  ({ title, desc, code: run(`await motor.run_for_degrees(port.A, ${deg}, ${speed})`) });
export const keepTurning = (ms = 4000, speed = 360): MechProgram =>
  ({ title: "Keep it going", desc: `Run the motor for ${ms / 1000} seconds.`, code: run(`motor.run(port.A, ${speed})\nawait runloop.sleep_ms(${ms})\nmotor.stop(port.A)`) });
export const handA = (min = -720, max = 720, label = "Motor A") => ({ port: "A", label, min, max });

export const FRAME = (job = "The beams everything is fixed to. The moving parts turn on pins and axles in its holes."): PieceDef => ({ tag: "frame", name: "Frame", job, whole: true });
export const MOTOR: PieceDef = { tag: "motor", name: "Large motor", job: "The input. Its rotor turns whatever is locked to the axle in its cross hole.", port: "A", device: "Large motor" };

/** The dynamics options of a mechanism, with its tags turned into placements. */
export function dynOptions(def: Mechanism, m: Model): DynOptions {
  const d = def.dynamics ?? {};
  const idx = (tags?: string[]) => new Set((tags ?? []).map(t => m.tags[t]).filter(i => i !== undefined));
  return { contact: idx(d.contact), freeRoot: d.freeRoot, clutch: idx(d.clutch), scenery: d.scenery };
}
