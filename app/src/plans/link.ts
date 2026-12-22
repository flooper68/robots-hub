import { MAX_BYTES, PlanFileError } from "./file";

/**
 * A library in a link: the file, compressed, in the part of the address after
 * "#", which browsers don't send to any server. The same code runs in the app
 * and in the agent tool.
 */
export const SITE = "https://robots.flooper.me/app/";
/** Longer links get cut by chat apps and mail programs; put the file online instead. */
export const LONG_LINK = 8_000;
/** What the app opens at all. */
const MAX_LINK = 1_500_000;

const pump = async (bytes: Uint8Array, through: GenericTransformStream, max: number): Promise<Uint8Array> => {
  const reader = (new Blob([bytes]).stream().pipeThrough(through as ReadableWritablePair<Uint8Array, Uint8Array>)).getReader();
  const parts: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    // a small link can unpack to something huge: stop before it does
    if ((n += value.length) > max) { void reader.cancel(); throw new PlanFileError("The library in this link is too big."); }
    parts.push(value);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
};

export async function pack(text: string): Promise<string> {
  const z = await pump(new TextEncoder().encode(text), new CompressionStream("deflate-raw"), MAX_BYTES);
  let s = "";
  for (let i = 0; i < z.length; i += 8192) s += String.fromCharCode(...z.subarray(i, i + 8192));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export async function unpack(packed: string): Promise<string> {
  const broken = "This link is incomplete. It may have been cut when it was sent: ask for the file instead.";
  if (packed.length > MAX_LINK || !/^[A-Za-z0-9_-]+$/.test(packed)) throw new PlanFileError(broken);
  try {
    const s = atob(packed.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder().decode(await pump(Uint8Array.from(s, c => c.charCodeAt(0)), new DecompressionStream("deflate-raw"), MAX_BYTES));
  } catch (e) { throw e instanceof PlanFileError ? e : new PlanFileError(broken); }
}

/** Where a library comes from: the address of a file, or the link itself. */
export type Source = { url: string } | { packed: string };
/** Where the site itself keeps libraries that agents made there: /l/<id>.json. In a link, "l.<id>" is enough. */
const HERE = () => (typeof location === "undefined" ? new URL(SITE).origin : location.origin);
export const HOSTED = /^[a-z0-9]{16,40}$/;
export const hostedFile = (id: string, origin = HERE()) => `${origin}/l/${id}.json`;
const hostedId = (url: string) => { const u = new URL(url), id = u.pathname.match(/^\/l\/([a-z0-9]+)\.json$/)?.[1]; return id && HOSTED.test(id) && u.origin === HERE() ? id : null; };
export const isHosted = (s: Source | null) => !!s && "url" in s && hostedId(s.url) !== null;
export const openHash = (s: Source) => `#/open/${"url" in s ? (isHosted(s) ? `l.${hostedId(s.url)}` : encodeURIComponent(s.url)) : `z.${s.packed}`}`;
export const openLink = (s: Source, site = SITE) => site + openHash(s);

/** The address of the file itself, when what was pasted is GitHub's page about it. */
function rawAddress(u: URL): URL {
  const p = u.pathname.split("/").filter(Boolean);
  if (u.hostname === "github.com" && (p[2] === "blob" || p[2] === "raw") && p.length > 4) return new URL(`https://raw.githubusercontent.com/${p[0]}/${p[1]}/${p.slice(3).join("/")}`);
  if (u.hostname === "gist.github.com" && p.length === 2) return new URL(`https://gist.githubusercontent.com/${p[0]}/${p[1]}/raw`);
  return u;
}
/** Reads what a person pastes, or what follows #/open/: our own link, or the address of a file. */
export function readSource(text: string): Source {
  let s = text.trim();
  const at = s.indexOf("#/open/");
  if (at >= 0) s = s.slice(at + 7);
  if (s.startsWith("z.")) return { packed: s.slice(2) };
  if (s.startsWith("l.") && HOSTED.test(s.slice(2))) return { url: hostedFile(s.slice(2)) };
  if (/^https?%3a/i.test(s)) { try { s = decodeURIComponent(s); } catch { /* not encoded after all */ } }
  let u: URL;
  try { u = new URL(s); } catch { throw new PlanFileError("That isn't an address. It should start with https://."); }
  const here = u.hostname === "localhost" || u.hostname === "127.0.0.1";
  if (u.protocol !== "https:" && !(u.protocol === "http:" && here)) throw new PlanFileError("The address should start with https://.");
  if (u.username || u.password) throw new PlanFileError("The address has a password in it. Use one without.");
  return { url: rawAddress(u).href };
}
