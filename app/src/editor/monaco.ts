import * as monaco from "monaco-editor/esm/vs/editor/edcore.main";
import "monaco-editor/esm/vs/basic-languages/python/python.contribution";
import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import LspWorker from "./pyls.worker?worker";

/**
 * Monaco, set up once for the app's Python programs: our light theme, and a Python
 * language server (Jedi in a worker, src/editor/pyls.worker.ts) behind completions,
 * hover, signature help, go to definition, references, rename and syntax errors.
 */
(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = { getWorker: () => new EditorWorker() };

monaco.editor.defineTheme("robots", {
  base: "vs", inherit: true,
  rules: [
    { token: "keyword", foreground: "7c3aa8", fontStyle: "bold" },
    { token: "number", foreground: "b5560b" },
    { token: "string", foreground: "0e6b58" },
    { token: "comment", foreground: "6e727a", fontStyle: "italic" },
    { token: "identifier", foreground: "18191b" },
    { token: "delimiter", foreground: "4a4d53" },
  ],
  colors: {
    "editor.background": "#ffffff",
    "editor.lineHighlightBackground": "#f7f9fd",
    "editor.lineHighlightBorder": "#00000000",
    "editorLineNumber.foreground": "#a3a7ae",
    "editorLineNumber.activeForeground": "#4a4d53",
    "editor.selectionBackground": "#cfe0f7",
    "editor.inactiveSelectionBackground": "#e3ecf8",
    "editor.wordHighlightBackground": "#eaf1fb",
    "editorCursor.foreground": "#18191b",
    "editorIndentGuide.background1": "#eeeff1",
    "editorWidget.border": "#e6e6e9",
    "editorSuggestWidget.selectedBackground": "#eaf1fb",
    "editorSuggestWidget.selectedForeground": "#18191b",
    "editorSuggestWidget.highlightForeground": "#1f5fb0",
    "editorSuggestWidget.focusHighlightForeground": "#1f5fb0",
  },
});

// --- the language server --------------------------------------------------------------
let worker: Worker | null = null, seq = 0;
const waiting = new Map<number, (r: unknown) => void>();
function ask<T>(method: string, code: string, line = 0, col = 0, name?: string): Promise<T | null> {
  if (!worker) {
    worker = new LspWorker();
    worker.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data.error ? null : e.data.result); };
  }
  const id = ++seq;
  return new Promise(res => { waiting.set(id, res as (r: unknown) => void); worker!.postMessage({ id, method, code, line, col, name }); });
}
/** Start the language server early (it takes a few seconds to load). */
export const warmUp = () => { void ask("diagnostics", ""); };

interface Comp { name: string; type: string; detail: string; insert: string; module: string }
const KIND: Record<string, monaco.languages.CompletionItemKind> = {
  function: monaco.languages.CompletionItemKind.Function, module: monaco.languages.CompletionItemKind.Module,
  class: monaco.languages.CompletionItemKind.Class, instance: monaco.languages.CompletionItemKind.Variable,
  statement: monaco.languages.CompletionItemKind.Variable, keyword: monaco.languages.CompletionItemKind.Keyword,
  param: monaco.languages.CompletionItemKind.Variable, property: monaco.languages.CompletionItemKind.Property,
  path: monaco.languages.CompletionItemKind.File,
};
const HUB = new Set(["hub", "motor", "motor_pair", "distance_sensor", "runloop", "color", "light_matrix", "sound", "orientation"]);

/** Program shapes, offered alongside the language server's completions. */
const SNIPPETS: [string, string, string][] = [
  ["main", "program skeleton", "from hub import port\nimport motor, runloop\n\nasync def main():\n\t${0:pass}\n\nrunloop.run(main())"],
  ["while True", "repeat forever", "while True:\n\t${0:pass}"],
  ["for range", "repeat n times", "for ${1:i} in range(${2:4}):\n\t${0:pass}"],
  ["await run_for_degrees", "turn a motor by degrees", "await motor.run_for_degrees(port.${1:A}, ${2:360}, ${3:360})"],
  ["await sleep_ms", "wait", "await runloop.sleep_ms(${1:500})"],
];

const code = (m: monaco.editor.ITextModel) => m.getValue();
let registered = false;
function register() {
  if (registered) return;
  registered = true;
  const L = "python";
  monaco.languages.registerCompletionItemProvider(L, {
    triggerCharacters: ["."],
    async provideCompletionItems(model, pos) {
      const word = model.getWordUntilPosition(pos);
      const range = new monaco.Range(pos.lineNumber, word.startColumn, pos.lineNumber, word.endColumn);
      const line = model.getLineContent(pos.lineNumber).slice(0, pos.column - 1); // before the wait: the editor may be gone after it
      const list = (await ask<Comp[]>("complete", code(model), pos.lineNumber, pos.column - 1)) ?? [];
      // the hub's own names first, then the file's, then Python's
      const rank = (c: Comp) => (HUB.has(c.module) || HUB.has(c.name) ? "0" : c.module === "main" ? "1" : "2");
      const items: monaco.languages.CompletionItem[] = list.map(c => ({
        label: { label: c.name, description: c.detail !== c.name ? c.detail : undefined },
        kind: KIND[c.type] ?? monaco.languages.CompletionItemKind.Text,
        insertText: c.name, range, sortText: rank(c) + c.name.toLowerCase(),
        data: { line: pos.lineNumber, col: pos.column - 1, name: c.name },
      }));
      if (!line.includes(".")) for (const [label, detail, body] of SNIPPETS) items.push({
        label: { label, description: detail }, kind: monaco.languages.CompletionItemKind.Snippet, insertText: body, range,
        insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, sortText: "3" + label,
      });
      return { suggestions: items };
    },
    async resolveCompletionItem(item) {
      const d = (item as unknown as { data?: { line: number; col: number; name: string } }).data;
      const model = monaco.editor.getModels().find(m => m.getLanguageId() === "python" && !m.isDisposed());
      if (!d || !model) return item;
      const r = await ask<{ doc: string; sig: string }>("details", code(model), d.line, d.col, d.name);
      if (r) { item.detail = r.sig || undefined; item.documentation = r.doc ? { value: r.doc } : undefined; }
      return item;
    },
  });
  monaco.languages.registerHoverProvider(L, {
    async provideHover(model, pos) {
      const w = model.getWordAtPosition(pos);
      if (!w) return null;
      const h = await ask<{ title: string; type: string; doc: string }>("hover", code(model), pos.lineNumber, pos.column - 1);
      if (!h) return null;
      return {
        range: new monaco.Range(pos.lineNumber, w.startColumn, pos.lineNumber, w.endColumn),
        contents: [{ value: "```python\n" + h.title + "\n```" }, ...(h.doc ? [{ value: h.doc }] : [])],
      };
    },
  });
  monaco.languages.registerSignatureHelpProvider(L, {
    signatureHelpTriggerCharacters: ["(", ","],
    signatureHelpRetriggerCharacters: [","],
    async provideSignatureHelp(model, pos) {
      const s = (await ask<{ label: string; params: string[]; index: number | null; doc: string }[]>("signatures", code(model), pos.lineNumber, pos.column - 1)) ?? [];
      if (!s.length) return null;
      return {
        value: {
          signatures: s.map(x => ({ label: x.label, documentation: x.doc ? { value: x.doc } : undefined, parameters: x.params.map(p => ({ label: p })) })),
          activeSignature: 0, activeParameter: s[0].index ?? 0,
        },
        dispose() {},
      };
    },
  });
  type Spot = { line: number; col: number; len: number };
  const rangeOf = (s: Spot) => new monaco.Range(s.line, s.col + 1, s.line, s.col + 1 + s.len);
  monaco.languages.registerDefinitionProvider(L, {
    async provideDefinition(model, pos) {
      const r = (await ask<Spot[]>("definition", code(model), pos.lineNumber, pos.column - 1)) ?? [];
      return r.map(s => ({ uri: model.uri, range: rangeOf(s) }));
    },
  });
  monaco.languages.registerReferenceProvider(L, {
    async provideReferences(model, pos) {
      const r = (await ask<Spot[]>("references", code(model), pos.lineNumber, pos.column - 1)) ?? [];
      return r.map(s => ({ uri: model.uri, range: rangeOf(s) }));
    },
  });
  monaco.languages.registerRenameProvider(L, {
    async provideRenameEdits(model, pos, newName) {
      const r = (await ask<Spot[]>("references", code(model), pos.lineNumber, pos.column - 1)) ?? [];
      return { edits: r.map(s => ({ resource: model.uri, versionId: undefined, textEdit: { range: rangeOf(s), text: newName } })) };
    },
  });
}

/** Syntax errors from the language server, as red squiggles. */
export async function lint(model: monaco.editor.ITextModel) {
  const errs = (await ask<{ line: number; col: number; endLine: number; endCol: number; message: string }[]>("diagnostics", code(model))) ?? [];
  if (model.isDisposed()) return;
  monaco.editor.setModelMarkers(model, "pyls", errs.map(e => ({
    severity: monaco.MarkerSeverity.Error, message: e.message.replace(/^SyntaxError: /, ""),
    startLineNumber: e.line, startColumn: e.col + 1, endLineNumber: e.endLine, endColumn: Math.max(e.endCol + 1, e.col + 2),
  })));
}

export function setupMonaco() { register(); return monaco; }
export { monaco };
