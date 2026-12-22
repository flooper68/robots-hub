import { newLibrary, writeLibrary } from "../src/plans/file";
import { check, no, parse, S, tool, toolsFor, unready, type Lib, type Tool } from "./tools";

/**
 * The shelf on the site: a library here is a Durable Object with one text in it.
 * There are no accounts. Whoever has a library's key can change it; its link has
 * only its id, which is made from the key and can't be turned back into it.
 */
export const KEY = /^lib_[a-z0-9]{32}$/;
/** A library nobody has opened or changed for this long is deleted. People who opened it keep their copy. */
export const KEPT_DAYS = 180;
const MAX = 1_000_000;

const LETTERS = "abcdefghijklmnopqrstuvwxyz234567"; // 32, so every letter is 5 even bits
const letters = (bytes: Uint8Array, n: number) => Array.from(bytes.subarray(0, n), b => LETTERS[b & 31]).join("");
export const newKey = () => `lib_${letters(crypto.getRandomValues(new Uint8Array(32)), 32)}`;
export const idOf = async (key: string) => letters(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))), 24);

export interface Desk { text: string | null; id: string; key: string; site: string; write(text: string): void; clear(): void }
const NONE: Desk = { text: null, id: "", key: "", site: "", write: () => no("There is no library here."), clear: () => {} };
const LIBRARY = "The library's key, which create_library gives: lib_ and 32 letters";

export function hostedTools(desk: Desk = NONE): Tool[] {
  const link = () => `${desk.site}/app/#/open/l.${desk.id}`;
  const open = (): Lib => (desk.text === null ? no("There is no library with this key. Start one with create_library, or check that the key is complete.") : parse(desk.text));
  const save = (_: unknown, l: Lib) => {
    const text = writeLibrary(l.info, l.plans);
    if (new TextEncoder().encode(text).length > MAX) no("This library is full. Start another one for the rest.");
    desk.write(text);
  };
  return toolsFor({
    kind: "hosted", key: { name: "library", about: LIBRARY }, open, save,
    own: ({ key, need }) => [
      tool("create_library", "Start a library, or change the name, author and description of one. Gives its key, which every other tool needs, and the link that opens it.", { library: S("The key of a library to change. Left out: a new one"), name: S("Its name"), by: S("Who made it, if they want that shown. Ask; don't guess"), about: S("What it is about") }, [], a => {
        const fresh = desk.text === null;
        if (fresh && a.library !== undefined) open();
        const l = fresh ? (a.name ? { info: newLibrary(""), plans: [] } : no("Give the library a name.")) : open();
        for (const k of ["name", "by", "about"] as const) if (typeof a[k] === "string") l.info[k] = a[k];
        save(null, l);
        return { library: desk.key, link: link(), ...l.info, items: l.plans.length, ...(fresh && { note: `Keep the key: whoever has it can change this library, and it can't be found again. Give the person the link, and the key only if they want to go on in another chat. The link shows the library as it is when it is opened. It is deleted after ${KEPT_DAYS} days without a visit.` }) };
      }),
      tool("link", "The link that opens this library in Robots Hub. It stays the same when the library changes.", key, need, () => {
        const full = open().plans.filter(p => p.parts.length);
        if (!full.length) no("There is nothing in this library to open yet.");
        return { link: link(), file: `${desk.site}/l/${desk.id}.json`, ...unready(full.filter(p => !check(p).ok).map(p => p.name)) };
      }, "reads"),
      tool("delete_library", "Delete the whole library, for good. Its link stops working. Ask the person first.", key, need, () => { const name = open().info.name; desk.clear(); return { deleted: name }; }, "removes"),
    ],
  });
}
