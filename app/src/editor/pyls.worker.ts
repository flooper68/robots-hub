/// <reference lib="webworker" />
/**
 * The editor's Python language server: Jedi, running on its own Pyodide in this
 * worker so it never slows the program runner. Knows the hub's API from typed stubs.
 * Messages in: { id, method, code, line, col, newName? } (line 1-based, col 0-based).
 */
import { STUBS, TIME } from "./stubs";

/** Where the app is served from ("/" in development; a sub-folder when built for a site). */
const BASE = import.meta.env.BASE_URL;

const SERVER = String.raw`
import jedi, json, sys
sys.path.insert(0, "/lsp/stubs")
_project = jedi.Project("/lsp", added_sys_path=["/lsp/stubs"], smart_sys_path=False)
_cache = {}

def _script(code):
    s = _cache.get("s")
    if s is None or _cache.get("code") != code:
        s = jedi.Script(code, path="/lsp/main.py", project=_project)
        _cache["s"], _cache["code"] = s, code
    return s

def _short(doc, n=600):
    doc = (doc or "").strip()
    return doc if len(doc) <= n else doc[:n] + "…"

def complete(code, line, col):
    out = []
    for c in _script(code).complete(line, col)[:120]:
        if c.name.startswith("_") and not c.name.startswith("__"):
            continue
        sig = ""
        try:
            sigs = c.get_signatures()
            if sigs: sig = sigs[0].to_string()
        except Exception:
            pass
        out.append({"name": c.name, "type": c.type, "detail": sig or c.description, "insert": c.complete, "module": c.module_name})
    return out

def details(code, line, col, name):
    for c in _script(code).complete(line, col):
        if c.name == name:
            return {"doc": _short(c.docstring(raw=True), 2000), "sig": ", ".join(s.to_string() for s in c.get_signatures())}
    return None

def hover(code, line, col):
    s = _script(code)
    try:
        names = s.help(line, col) or s.infer(line, col)
    except Exception:
        return None
    for n in names:
        sigs = []
        try: sigs = [x.to_string() for x in n.get_signatures()]
        except Exception: pass
        doc = n.docstring(raw=True)
        if not sigs and not doc and n.type == "keyword": continue
        return {"title": sigs[0] if sigs else (n.full_name or n.name), "type": n.type, "doc": _short(doc, 1500)}
    return None

def signatures(code, line, col):
    out = []
    for s in _script(code).get_signatures(line, col):
        out.append({"label": s.to_string(), "params": [p.to_string() for p in s.params], "index": s.index, "doc": _short(s.docstring(raw=True))})
    return out

def _here(names):
    return [{"line": n.line, "col": n.column, "len": len(n.name)} for n in names if n.module_path and str(n.module_path).endswith("main.py") and n.line]

def definition(code, line, col):
    try: return _here(_script(code).goto(line, col, follow_imports=True))
    except Exception: return []

def references(code, line, col):
    try: return _here(_script(code).get_references(line, col, scope="file"))
    except Exception: return []

def diagnostics(code):
    out = []
    for e in _script(code).get_syntax_errors():
        out.append({"line": e.line, "col": e.column, "endLine": e.until_line, "endCol": e.until_column, "message": e.get_message()})
    return out
`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let py: Promise<any> | null = null;
function start() {
  if (!py) py = (async () => {
    // Pyodide lives in public/, outside the bundle: load its module from a blob so the dev server leaves it alone
    const src = await (await fetch(`${BASE}pyodide/pyodide.mjs`)).text();
    const { loadPyodide } = await import(/* @vite-ignore */ URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    const p = await loadPyodide({ indexURL: new URL(`${BASE}pyodide/`, self.location.origin).href });
    await p.loadPackage(["jedi"]);
    for (const [path, src] of Object.entries(STUBS)) {
      const full = "/lsp/stubs/" + path, dir = full.slice(0, full.lastIndexOf("/"));
      p.FS.mkdirTree(dir);
      p.FS.writeFile(full, src);
    }
    p.runPython(`import jedi, pathlib
with open(pathlib.Path(jedi.__file__).parent / "third_party/typeshed/stdlib/2and3/time.pyi", "a") as f:
    f.write(${JSON.stringify(TIME)})`);
    p.runPython(SERVER);
    return p;
  })();
  return py;
}
start();

self.onmessage = async (e: MessageEvent) => {
  const { id, method, code, line, col, name } = e.data;
  try {
    const p = await start();
    const fn = p.globals.get(method);
    const args = method === "diagnostics" ? [code] : method === "details" ? [code, line, col, name] : [code, line, col];
    const res = fn(...args);
    const js = res?.toJs ? res.toJs({ dict_converter: Object.fromEntries }) : res;
    res?.destroy?.();
    fn.destroy();
    self.postMessage({ id, result: js ?? null });
  } catch (err) {
    self.postMessage({ id, error: String((err as Error)?.message ?? err) });
  }
};
