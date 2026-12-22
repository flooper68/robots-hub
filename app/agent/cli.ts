import { createInterface } from "node:readline";
import { TOOLS } from "./local";
import { answer, NOT_JSON, type Message } from "./rpc";
import { asText, messageOf } from "./tools";

/**
 * robots-hub.mjs: one file, no installation. As commands:
 *   node robots-hub.mjs <tool> '{"file": "library.json"}'
 * and as an MCP server for one computer, over standard input and output:
 *   node robots-hub.mjs mcp
 */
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
    console.log(asText(await t.run(args)));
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
  const send = (m: object | null) => { if (m) process.stdout.write(JSON.stringify(m) + "\n"); };
  // the tools print nothing, but a library they use might, and only messages may go out here
  console.log = console.info = console.warn = console.error;
  const call = async (name: string, args: Record<string, unknown>) => { const t = TOOLS.find(t => t.name === name); return t ? asText(await t.run(args)) : null; };
  let turn = Promise.resolve(); // one at a time: two changes to one file must not cross
  createInterface({ input: process.stdin }).on("line", line => {
    if (!line.trim()) return;
    let m: Message;
    try { m = JSON.parse(line) as Message; } catch { send(NOT_JSON); return; }
    turn = turn.then(async () => send(await answer(m, { tools: TOOLS, call, about: "Makes libraries of robots and mechanisms for Robots Hub, in a file on this computer. Read the guide tool first." })));
  });
}
