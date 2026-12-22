import { useSyncExternalStore } from "react";
import { MAX_BYTES, PlanFileError, readLibrary, type LibraryInfo } from "./file";
import { isHosted, openLink, unpack, type Source } from "./link";
import type { Plan } from "./plan";
import { dropExtras, setShared } from "./store";

/**
 * Libraries other people (or their agents) made, opened from a link. The whole
 * file is kept in this browser, so an opened library works offline and doesn't
 * change by itself: a new version is fetched and shown when you ask for it.
 */
export interface Library extends LibraryInfo { source: Source | null; opened: number; text: string; plans: Plan[] }
/** A library that was read but not opened yet. */
export interface Found { key: string; info: LibraryInfo; plans: Plan[]; source: Source | null; text: string }

const PREFIX = "rh:library:";

/** A short name for a text, the same every time (cyrb53). */
function hash(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Reads a library's text. Its plans get names of their own here, so they never mix with yours or another library's. */
export function findLibrary(text: string, source: Source | null): Found {
  const { info, plans } = readLibrary(text);
  const full = plans.filter(p => p.parts.length);
  if (!full.length) throw new PlanFileError("Nothing in this library has any parts yet.");
  // one address is one library; without one, the library's own id says which it is
  const key = hash(source && "url" in source ? source.url : info.id ? `id:${info.id}` : text);
  const seen = new Set<string>();
  return {
    key, info, source, text,
    plans: full.map((p, i) => {
      const id = seen.has(p.id) ? `${p.id}:${i}` : p.id;
      seen.add(p.id);
      return { ...p, id: `plan-x${hash(`${key}/${id}`)}`, blurb: p.blurb || `From ${info.name}.` };
    }),
  };
}

let libraries: Library[] | null = null;
const subs = new Set<() => void>();
function load(): Library[] {
  const out: Library[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!;
      if (!key.startsWith(PREFIX)) continue;
      try {
        const s = JSON.parse(localStorage.getItem(key)!) as Pick<Library, "source" | "opened" | "text">;
        out.push(toLibrary(findLibrary(s.text, s.source), s.opened));
      } catch { console.warn(`Skipped a library that can't be read: ${key}`); }
    }
  } catch { /* storage is blocked */ }
  return out.sort((a, b) => b.opened - a.opened);
}
const toLibrary = (f: Found, opened: number): Library => ({ ...f.info, id: f.key, source: f.source, opened, text: f.text, plans: f.plans });
function changed(next: Library[]) {
  libraries = next;
  setShared(new Map(next.flatMap(l => l.plans.map(plan => [plan.id, { plan, library: { id: l.id, name: l.name } }] as const))));
  subs.forEach(f => f());
}
const list = () => libraries ?? (changed(load()), libraries!);
/** Read the opened libraries, before anything asks for one of their plans. */
export const startLibraries = () => { list(); };
if (typeof window !== "undefined") window.addEventListener("storage", e => { if (e.key === null || e.key.startsWith(PREFIX)) changed(load()); });

export const libraryById = (id: string) => list().find(l => l.id === id);
export function useLibraries(): Library[] { return useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, list); }

/** Keep a library in this browser; a newer version takes the place of the older one. */
export function keepLibrary(f: Found): { library: Library; saved: boolean } {
  const library = toLibrary(f, Date.now());
  const gone = libraryById(f.key)?.plans.filter(p => !f.plans.some(q => q.id === p.id)) ?? [];
  gone.forEach(p => dropExtras(p.id));
  changed([library, ...list().filter(l => l.id !== f.key)]);
  try { localStorage.setItem(PREFIX + f.key, JSON.stringify({ source: f.source, opened: library.opened, text: f.text })); return { library, saved: true }; } catch { return { library, saved: false }; }
}
export function removeLibrary(id: string): () => void {
  const l = libraryById(id);
  try { localStorage.removeItem(PREFIX + id); } catch { /* blocked */ }
  changed(list().filter(x => x.id !== id));
  return () => { if (l) keepLibrary({ key: l.id, info: { ...l, id: "" }, plans: l.plans, source: l.source, text: l.text }); };
}

/** Get a library from where it is. Nothing is kept, and nothing in it runs. */
export async function fetchLibrary(source: Source): Promise<Found> {
  return findLibrary("packed" in source ? await unpack(source.packed) : await download(source.url), source);
}
async function download(url: string): Promise<string> {
  const host = new URL(url).host;
  let r: Response;
  try { r = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", cache: "no-cache", signal: AbortSignal.timeout(20_000) }); }
  catch { throw new PlanFileError(`${host} didn't answer, or it doesn't let other websites read its files. A public file on GitHub works.`); }
  if (r.status === 404 && isHosted({ url })) throw new PlanFileError("There is no library at this link any more. One that nobody opens for 180 days is deleted. If you made it, check that the link is complete.");
  if (!r.ok) throw new PlanFileError(r.status === 404 ? `There is no file at this address on ${host}. If it is in a private repository, only its owner can read it.` : `${host} answered with an error (${r.status}).`);
  const big = () => new PlanFileError("The file is too big to be a library.");
  if (+(r.headers.get("content-length") ?? 0) > MAX_BYTES) throw big();
  const reader = r.body!.getReader(), decode = new TextDecoder();
  let out = "", n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return out + decode.decode();
    if ((n += value.length) > MAX_BYTES) { void reader.cancel(); throw big(); }
    out += decode.decode(value, { stream: true });
  }
}
/** The link that opens a library again, somewhere else. Null when it came from a file. */
export const linkOf = (l: Pick<Library, "source">, site?: string) => (l.source ? openLink(l.source, site) : null);
export const hostOf = (s: Source | null) => (!s ? "a file" : isHosted(s) ? "an agent, on this site" : "url" in s ? new URL(s.url).host : "a link");
