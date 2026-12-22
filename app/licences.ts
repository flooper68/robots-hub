import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";

const here = (f: string) => join(import.meta.dirname, "licences", f);
const text = (f: string) => readFileSync(here(f), "utf8").trim();
const apache = () => "Licensed under Apache-2.0; the full text is at the end of this file.";

/** Copied next to the bundle rather than bundled, so the module list below doesn't see them. */
const COPIED: [string, string, () => string][] = [
  ["Pyodide 0.26.4 (CPython compiled to WebAssembly, with its standard library)", "https://github.com/pyodide/pyodide", () => "The Pyodide repository is licensed under the Mozilla Public License 2.0 (https://www.mozilla.org/MPL/2.0/); its npm package says Apache-2.0.\nThe source of this version is at https://github.com/pyodide/pyodide/tree/0.26.4.\nCPython and its standard library are under the PSF License Agreement: https://docs.python.org/3/license.html"],
  ["Jedi 0.19.1", "https://github.com/davidhalter/jedi", () => text("jedi.txt")],
  ["typeshed (inside Jedi)", "https://github.com/python/typeshed", () => text("jedi-typeshed.txt")],
  ["django-stubs (inside Jedi)", "https://github.com/typeddjango/django-stubs", () => text("jedi-django-stubs.txt")],
  ["parso 0.8.4", "https://github.com/davidhalter/parso", () => text("parso.txt")],
];
/** Packages published without a licence file of their own. */
const NO_FILE: Record<string, () => string> = {
  "@react-three/fiber": () => text("react-three-fiber.txt"),
  "@dimforge/rapier3d-compat": apache,
};

/** Writes licences.txt into the build: every npm package that ended up in the bundle, with its licence text. */
export function licences(): Plugin {
  return {
    name: "robots-hub:licences",
    apply: "build",
    generateBundle(_, bundle) {
      const dirs = new Map<string, string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk") continue;
        for (const [id, m] of Object.entries(chunk.modules)) {
          const at = id.replace(/^\0/, "").match(/^(.*\/node_modules\/((?:@[^/]+\/)?[^/]+))\//);
          if (at && m.renderedLength > 0) dirs.set(at[2], at[1]);
        }
      }
      // the editor's worker is a bundle of its own, from the same package
      const out: string[] = ["Robots Hub's own code is MIT licensed. It is built with the software below.\nThe part shapes in ldraw/ are separate: see ldraw/LICENSE.txt and https://robots.flooper.me/credits/"];
      for (const [name, dir] of [...dirs].sort(([a], [b]) => a.localeCompare(b))) {
        const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
        const file = readdirSync(dir).find(f => /^licen[cs]e/i.test(f));
        const body = file ? readFileSync(join(dir, file), "utf8").trim() : NO_FILE[name]?.();
        if (!body) this.error(`${name} has no licence file: add its text to licences.ts`);
        const url = typeof pkg.repository === "string" ? pkg.repository : pkg.repository?.url ?? pkg.homepage ?? "";
        out.push(`${name} ${pkg.version} (${pkg.license})\n${url}\n\n${body}`);
        const notices = join(dir, "ThirdPartyNotices.txt");
        if (existsSync(notices)) out.push(`${name}: third-party notices\n\n${readFileSync(notices, "utf8").trim()}`);
      }
      for (const [name, url, body] of COPIED) out.push(`${name}\n${url}\n\n${body()}`);
      out.push(text("Apache-2.0.txt"));
      this.emitFile({ type: "asset", fileName: "licences.txt", source: out.join(`\n\n${"=".repeat(78)}\n\n`) + "\n" });
    },
  };
}
