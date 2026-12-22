import { MORE } from "../parts/more";
import type { PartRef } from "../projects/types";

/** About how heavy each part is, in grams: good enough to see whether a model tips over or a motor can lift it. */
export function grams(p: PartRef): number {
  const a = p.args ?? {}, n = +(a.n ?? 0);
  if (Object.hasOwn(MORE, p.part)) return MORE[p.part].grams(a);
  switch (p.part) {
    case "hub": return 160;
    case "motorL": return 64;
    case "motorM": return 40;
    case "distance": return 22;
    case "beam": return 0.24 * n;
    case "lbeam": return 0.24 * (+a.a + +a.b - 1);
    case "beam2": return 0.45;
    case "link": return 0.7;
    case "hframe": return 2.4;
    case "gear": return { 12: 0.6, 20: 1.2, 28: 2.2, 36: 3.4 }[+a.teeth] ?? 1.5;
    case "rack": return 0.45 * n;
    case "qrack": return 5;
    case "wheel": return +a.d >= 80 ? 38 : +a.d >= 40 ? 18 : 4;
    case "axle": return 0.15 * +a.length;
    case "pulley": return 1;
    case "ball": return 1.9 * 3;
    case "bush": return 0.15;
    case "pin": case "smoothPin": return 0.2;
    case "longPin": case "smoothLongPin": case "axlePin3": return 0.35;
    default: return p.part === "ld" ? 2 : 0.2;
  }
}
/** What the motors can hold all day, in N·cm (the makers' figures: large 25, medium 15 or so at a useful speed; a little less here). */
export const TORQUE: Record<string, number> = { motorL: 18, motorM: 8 };
