import { useCallback, useSyncExternalStore } from "react";

/**
 * Tiny app-wide store backed by localStorage: build progress, part ticks,
 * missing parts, edited programs. Every component using the same key sees
 * the same value and re-renders when it changes.
 */
const mem = new Map<string, unknown>();
const subs = new Map<string, Set<() => void>>();

function read<T>(key: string, initial: T): T {
  if (mem.has(key)) return mem.get(key) as T;
  let v = initial;
  try { const raw = localStorage.getItem("rh:" + key); if (raw != null) v = JSON.parse(raw) as T; } catch { /* blocked */ }
  // A plain default isn't kept: the next reader may have another one, such as the
  // starter program of a plan that has changed since. Objects are, so they stay the same object.
  if (v !== initial || (typeof initial === "object" && initial !== null)) mem.set(key, v);
  return v;
}

export function writeStore<T>(key: string, value: T) {
  mem.set(key, value);
  try { localStorage.setItem("rh:" + key, JSON.stringify(value)); } catch { /* blocked */ }
  subs.get(key)?.forEach(f => f());
}

/** Forget a value, e.g. what was saved for a plan that is gone. */
export function dropStore(key: string) {
  mem.delete(key);
  try { localStorage.removeItem("rh:" + key); } catch { /* blocked */ }
  subs.get(key)?.forEach(f => f());
}

export function readStore<T>(key: string, initial: T): T { return read(key, initial); }

export function useStore<T>(key: string, initial: T): [T, (v: T | ((old: T) => T)) => void] {
  const subscribe = useCallback((f: () => void) => {
    const set = subs.get(key) ?? subs.set(key, new Set()).get(key)!;
    set.add(f);
    return () => set.delete(f);
  }, [key]);
  const value = useSyncExternalStore(subscribe, () => read(key, initial));
  const set = useCallback((v: T | ((old: T) => T)) => {
    const next = typeof v === "function" ? (v as (o: T) => T)(read(key, initial)) : v;
    writeStore(key, next);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, set];
}
