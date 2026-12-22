import { createInterface } from "node:readline";
import { messageOf, TOOLS } from "./tools";

/**
 * robots-hub.mjs: one file, no installation. As commands:
 *   node robots-hub.mjs <tool> '{"file": "library.json"}'
 * and as an MCP server for one computer, over standard input and output:
 *   node robots-hub.mjs mcp
 */
/** JSON with everything short on one line: a part is a line, not twenty. */
function json(x: unknown, pad = ""): string {
  const flat = JSON.stringify(x);
  if (x === null || typeof x !== "object" || flat.length + pad.length < 170) return flat;
  const more = pad + " ", list = Array.isArray(x);
  const rows = list ? x.map(y => more + json(y, more)) : Object.entries(x).filter(([, y]) => y !== undefined).map(([k, y]) => `${more}${JSON.stringify(k)}: ${json(y, more)}`);
  return `${list ? "[" : "{"}\n${rows.join(",\n")}\n${pad}${list ? "]" : "}"}`;
}
const text = (x: unknown) => (typeof x === "string" ? x : json(x));
const [command, input] = process.argv.slice(2);

if (command === "mcp") serve();
else if (command === "help" && input) {
  const t = TOOLS.find(t => t.name === input);
  console.log(t ? `${t.name}: ${t.description}\n${args(t.inputSchema as Shape, " ")}` : `There is no tool “${input}”.`);
} else if (!command || command === "help" || command === "--help") {
  console.log(`Robots Hub libraries, for agents. Start with: node robots-hub.mjs guide\n\nnode robots-hub.mjs <tool> '<JSON arguments>'   (or - to read them from standard input)\nnode robots-hub.mjs mcp                         runs it as a local MCP server\nnode robots-hub.mjs help <tool>                 what its arguments mean\n`);
  for (const t of TOOLS) console.log(`${t.name}\n  ${t.description}\n  ${Object.keys(t.inputSchema.properties).map(k => (t.inputSchema.required?.includes(k) ? k : `[${k}]`)).join(" ")}\n`);
} else {
  try {
    const t = TOOLS.find(t => t.name === command);
    if (!t) throw new Error(`there is no tool “${command}”. Try: node robots-hub.mjs help`);
    const raw = input === "-" ? await new Response(process.stdin as unknown as BodyInit).text() : input;
    let args: Record<string, unknown> = {};
    if (raw) try { args = JSON.parse(raw) as typeof args; } catch { throw new Error("the arguments aren't JSON"); }
    console.log(text(await t.run(args)));
  } catch (e) { console.error(messageOf(e)); process.exitCode = 1; }
}

interface Shape { type?: string; description?: string; properties?: Record<string, Shape>; required?: string[]; items?: Shape; enum?: string[] }
function args(s: Shape, pad: string): string {
  return Object.entries(s.properties ?? {}).map(([k, p]) => {
    const inner = p.properties ? p : p.items?.properties ? p.items : null;
    return `${pad}${k}${s.required?.includes(k) ? " (needed)" : ""}: ${[p.type, p.enum?.join(" | "), p.description].filter(Boolean).join(" · ")}${inner ? `\n${args(inner, pad + "   ")}` : ""}`;
  }).join("\n");
}

function serve() {
  const KNOWN = ["2025-06-18", "2025-03-26", "2024-11-05"];
  const send = (m: object) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
  // the tools print nothing, but a library they use might, and only messages may go out here
  console.log = console.info = console.warn = console.error;
  let turn = Promise.resolve(); // one at a time: two changes to one file must not cross
  createInterface({ input: process.stdin }).on("line", line => {
    if (!line.trim()) return;
    let m: { id?: string | number | null; method?: string; params?: Record<string, unknown> };
    try { m = JSON.parse(line) as typeof m; } catch { send({ id: null, error: { code: -32700, message: "Not JSON" } }); return; }
    if (m.id === undefined || !m.method) return; // a notification, or an answer to nothing
    const { id, method, params = {} } = m;
    turn = turn.then(async () => {
      if (method === "initialize") send({ id, result: { protocolVersion: KNOWN.includes(String(params.protocolVersion)) ? params.protocolVersion : KNOWN[0], capabilities: { tools: {} }, serverInfo: { name: "robots-hub", version: "1.0.0" }, instructions: "Makes libraries of robots and mechanisms for Robots Hub, in a file on this computer. Read the guide tool first." } });
      else if (method === "ping") send({ id, result: {} });
      else if (method === "tools/list") send({ id, result: { tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) } });
      else if (method === "tools/call") {
        const t = TOOLS.find(t => t.name === params.name);
        if (!t) { send({ id, error: { code: -32602, message: `There is no tool “${String(params.name)}”` } }); return; }
        try { send({ id, result: { content: [{ type: "text", text: text(await t.run((params.arguments ?? {}) as Record<string, unknown>)) }] } }); }
        catch (e) { send({ id, result: { content: [{ type: "text", text: messageOf(e) }], isError: true } }); }
      } else send({ id, error: { code: -32601, message: `Unknown method ${method}` } });
    });
  });
}
