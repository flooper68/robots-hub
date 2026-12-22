import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { newLibrary, writeLibrary } from "../src/plans/file";
import { openLink, readSource } from "../src/plans/link";
import { no, packedLink, parse, S, tool, toolsFor, type Lib } from "./tools";

/** The shelf for one computer: every library is a file there. */
function pathOf(file: unknown): string {
  if (typeof file !== "string" || !file.endsWith(".json")) return no("Give the library's file, ending in .json.");
  return resolve(file);
}
function open(file: unknown): Lib {
  const path = pathOf(file);
  return existsSync(path) ? parse(readFileSync(path, "utf8")) : no(`There is no ${file}. Make it with create_library.`);
}
function save(file: unknown, l: Lib) {
  // written beside it first, so a crash can't leave half a file
  const path = pathOf(file);
  writeFileSync(`${path}.part`, writeLibrary(l.info, l.plans) + "\n");
  renameSync(`${path}.part`, path);
}

export const TOOLS = toolsFor({
  kind: "local", key: { name: "file", about: "The library's file, for example library.json" }, open, save,
  own: ({ key, need, ref }) => [
    tool("create_library", "Start a library file, or change the name, author and description of one.", { ...key, name: S("Its name"), by: S("Who made it, if they want that shown. Ask; don't guess"), about: S("What it is about") }, need, a => {
      const path = pathOf(ref(a)), l = existsSync(path) ? open(path) : a.name ? { info: newLibrary(""), plans: [] } : no("Give the library a name.");
      for (const k of ["name", "by", "about"] as const) if (typeof a[k] === "string") l.info[k] = a[k];
      save(path, l);
      return { file: path, ...l.info, items: l.plans.length };
    }),
    tool("link", "The link that opens this library in Robots Hub. The whole library is in it. For a library that is online already, give the address of its file.", { ...key, url: S("Where the file is online, for example its page on GitHub") }, need, a => {
      if (a.url !== undefined) return { link: openLink(readSource(String(a.url))), note: "Anyone who opens it gets the file as it is at that address." };
      const l = open(ref(a));
      return packedLink(l.info, l.plans);
    }, "reads"),
  ],
});
