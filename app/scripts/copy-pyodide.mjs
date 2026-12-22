// Copies the Python runtime (Pyodide) into public/ so the app works offline.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
const src = new URL("../node_modules/pyodide/", import.meta.url).pathname;
const dst = new URL("../public/pyodide/", import.meta.url).pathname;
mkdirSync(dst, { recursive: true });
for (const f of ["pyodide.js", "pyodide.asm.js", "pyodide.asm.wasm", "pyodide.mjs", "python_stdlib.zip", "pyodide-lock.json"]) cpSync(src + f, dst + f);
// the editor's Python language server (Jedi) runs on Pyodide too. Its wheels are vendored here, so an
// install (including the site build) needs no network; if the Pyodide version changes, fetch the new ones.
const lock = JSON.parse(readFileSync(dst + "pyodide-lock.json", "utf8"));
const version = JSON.parse(readFileSync(src + "package.json", "utf8")).version;
const vendor = new URL("../vendor/pyodide/", import.meta.url).pathname;
for (const name of ["jedi", "parso"]) {
  const file = lock.packages[name].file_name;
  if (existsSync(vendor + file)) { cpSync(vendor + file, dst + file); continue; }
  const res = await fetch(`https://cdn.jsdelivr.net/pyodide/v${version}/full/${file}`);
  if (!res.ok) throw new Error(`${file} is not in vendor/pyodide and couldn't be fetched (${res.status})`);
  writeFileSync(vendor + file, Buffer.from(await res.arrayBuffer()));
  cpSync(vendor + file, dst + file);
  console.warn(`fetched ${file} into vendor/pyodide: commit it`);
}
console.log("pyodide copied to public/pyodide");
