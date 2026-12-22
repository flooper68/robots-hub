import { useEffect, useRef } from "react";
import { lint, setupMonaco, warmUp, type monaco as M } from "../editor/monaco";

/**
 * The program editor: Monaco (the editor inside VS Code) with a Python language
 * server: completions with docs for the hub's API, hover, signature help, go to
 * definition, rename, syntax errors as you type. Plus our own: the failing line
 * marked after a run, and clickable numbers (the Tune panel).
 * Shortcuts: ⌘↵ run, Esc stop, and all of Monaco's (see SHORTCUTS).
 */
export interface EditorProps {
  value: string;
  onChange: (code: string) => void;
  readOnly?: boolean;
  onRun: () => void;
  onStop: () => void;
  /** The number the Tune panel is showing: line index (0-based) and column. */
  tuned?: { line: number; start: number } | null;
  onPickNumber?: (line: number, start: number) => void;
  error?: { line: number; message: string } | null;
}

const NUM = /(?<![\w)\]])-\d+(?:\.\d+)?|(?<![\w.])\d+(?:\.\d+)?/g;
const monoFont = () => getComputedStyle(document.documentElement).getPropertyValue("--mono").trim() || "ui-monospace, monospace";

export function CodeEditor(props: EditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const ed = useRef<M.editor.IStandaloneCodeEditor | null>(null);
  const paintRef = useRef<() => void>(() => {});
  const latest = useRef(props);
  latest.current = props;

  useEffect(() => {
    const monaco = setupMonaco();
    warmUp();
    const model = monaco.editor.createModel(props.value, "python");
    model.updateOptions({ tabSize: 4, insertSpaces: true });
    const e = monaco.editor.create(host.current!, {
      model, theme: "robots", readOnly: !!props.readOnly,
      fontFamily: monoFont(), fontSize: 12.5, lineHeight: 22, fontLigatures: false,
      minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true,
      padding: { top: 10, bottom: 10 }, lineNumbersMinChars: 3, glyphMargin: false, folding: true,
      renderLineHighlight: "line", overviewRulerBorder: false, hideCursorInOverviewRuler: true,
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
      fixedOverflowWidgets: true, suggest: { showWords: false, preview: true }, quickSuggestions: { other: true, comments: false, strings: false },
      guides: { indentation: true }, smoothScrolling: true, stickyScroll: { enabled: false }, wordBasedSuggestions: "off",
    });
    ed.current = e;
    const marks = e.createDecorationsCollection([]);
    const K = monaco.KeyMod, C = monaco.KeyCode;
    e.addCommand(K.CtrlCmd | C.Enter, () => latest.current.onRun());
    e.addCommand(K.CtrlCmd | C.KeyS, () => {}); // it saves as you type
    e.addCommand(C.Escape, () => latest.current.onStop(), "!suggestWidgetVisible && !findWidgetVisible && !parameterHintsVisible && !renameInputVisible && !editorHasMultipleSelections");

    let timer = 0;
    const relint = () => { clearTimeout(timer); timer = window.setTimeout(() => void lint(model), 350); };
    const paint = () => {
      const sel = latest.current.tuned, d: M.editor.IModelDeltaDecoration[] = [];
      for (let ln = 1; ln <= model.getLineCount(); ln++) {
        const text = model.getLineContent(ln), hash = text.indexOf("#");
        for (const m of text.matchAll(NUM)) {
          if (hash >= 0 && m.index! > hash) break; // not in comments
          const on = sel && sel.line === ln - 1 && sel.start === m.index;
          d.push({ range: new monaco.Range(ln, m.index! + 1, ln, m.index! + 1 + m[0].length), options: { inlineClassName: on ? "mo-tunable mo-tunable-on" : "mo-tunable" } });
        }
      }
      marks.set(d);
    };
    paintRef.current = paint;
    paint(); relint();
    const sub = model.onDidChangeContent(() => {
      latest.current.onChange(model.getValue());
      monaco.editor.setModelMarkers(model, "run", []); // the run error was about the old code
      paint(); relint();
    });
    // a click on a number opens it in the Tune panel
    const click = e.onMouseDown(ev => {
      const p = ev.target.position;
      if (!p || ev.event.rightButton) return;
      const text = model.getLineContent(p.lineNumber), col = p.column - 1;
      for (const m of text.matchAll(NUM)) {
        if (col >= m.index! && col <= m.index! + m[0].length) { latest.current.onPickNumber?.(p.lineNumber - 1, m.index!); break; }
      }
    });
    return () => { clearTimeout(timer); sub.dispose(); click.dispose(); e.dispose(); model.dispose(); ed.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // outside changes (Tune panel, Reset code) flow into the editor, keeping the cursor
  useEffect(() => {
    const e = ed.current, model = e?.getModel();
    if (!e || !model || model.getValue() === props.value) return;
    const sel = e.getSelections();
    model.pushEditOperations(sel ?? [], [{ range: model.getFullModelRange(), text: props.value }], () => sel);
  }, [props.value]);
  useEffect(() => { ed.current?.updateOptions({ readOnly: !!props.readOnly }); }, [props.readOnly]);
  useEffect(() => { paintRef.current(); }, [props.tuned?.line, props.tuned?.start]);
  useEffect(() => {
    const e = ed.current, model = e?.getModel();
    if (!e || !model) return;
    const monaco = setupMonaco(), err = props.error;
    if (!err || err.line < 1 || err.line > model.getLineCount()) { monaco.editor.setModelMarkers(model, "run", []); return; }
    const text = model.getLineContent(err.line), start = text.length - text.trimStart().length + 1;
    monaco.editor.setModelMarkers(model, "run", [{ severity: monaco.MarkerSeverity.Error, message: err.message, startLineNumber: err.line, startColumn: start, endLineNumber: err.line, endColumn: Math.max(start + 1, text.length + 1) }]);
    e.revealLineInCenterIfOutsideViewport(err.line);
  }, [props.error]);

  return <div ref={host} className="mo-host" />;
}

/** The keyboard shortcuts, for the help popover. */
export const SHORTCUTS: [string, string][] = [
  ["⌘ ↵", "Run"], ["Esc", "Stop"], ["⌃ Space", "Suggest code"], ["⇧⌘ Space", "Show the parameters"], ["F12", "Go to definition"],
  ["F2", "Rename everywhere"], ["⇧F12", "Find all uses"], ["⌘ F / ⌥⌘ F", "Find / replace"], ["⌘ D", "Select the next match"], ["⇧⌘ L", "Select every match"],
  ["⌥ click", "Add a cursor"], ["⌥⌘ ↑ / ↓", "Add a cursor above / below"], ["⌘ /", "Comment a line"], ["⌥ ↑ / ↓", "Move the line"],
  ["⇧⌥ ↑ / ↓", "Copy the line"], ["⇧⌘ K", "Delete the line"], ["⌘ ] / [", "Indent / outdent"], ["⌥⌘ [ / ]", "Fold / unfold"],
  ["⌘ L", "Select the line"], ["⌃ G", "Go to line"], ["F1", "All commands"], ["⌘ Z / ⇧⌘ Z", "Undo / redo"],
];
