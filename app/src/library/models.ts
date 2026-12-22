import type { Model } from "./build";
import { mechanismById } from "./mechanisms";

export * from "./build";

const cache = new WeakMap<object, Model>(); // your own mechanism is a new object after every change
/** The working model for a mechanism, built once. */
export function modelOf(id: string): Model | null {
  const m = mechanismById(id);
  if (!m) return null;
  if (!cache.has(m)) cache.set(m, m.build());
  return cache.get(m)!;
}
