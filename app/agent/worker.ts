import { DurableObject } from "cloudflare:workers";
import { hostedTools, idOf, KEPT_DAYS, KEY, newKey, type Desk } from "./hosted";
import { inParts } from "./ranges";
import { answer, MODERN, NOT_JSON, versionOf, type Message } from "./rpc";
import { asText, messageOf, no, type Obj } from "./tools";

/**
 * The only code of this site that runs on a server: /mcp, where agents make
 * libraries, /l/<id>.json, where the app reads them, and the videos, which are
 * sent in parts. Everything else is files.
 */
interface Limit { limit(o: { key: string }): Promise<{ success: boolean }> }
interface Env { ASSETS: { fetch(r: Request): Promise<Response> }; LIBRARIES: DurableObjectNamespace<LibraryShelf>; CALLS: Limit; STARTS: Limit }

const DAY = 86_400_000;
/** One library. Its calls come one at a time, so two changes can't cross. */
export class LibraryShelf extends DurableObject {
  private text() { return this.ctx.storage.kv.get<string>("text") ?? null; }
  /** Put off the day it is deleted, at most once a day. */
  private async visited() {
    const at = await this.ctx.storage.getAlarm(), until = Date.now() + KEPT_DAYS * DAY;
    if (at === null || until - at > DAY) await this.ctx.storage.setAlarm(until);
  }
  async read(): Promise<string | null> {
    const text = this.text();
    if (text !== null) await this.visited();
    return text;
  }
  async run(name: string, args: Obj, key: string, id: string, site: string): Promise<{ text: string; bad?: boolean }> {
    let cleared = false;
    const desk: Desk = { text: this.text(), id, key, site, write: text => this.ctx.storage.kv.put("text", text), clear: () => { cleared = true; } };
    try {
      const text = asText(await hostedTools(desk).find(t => t.name === name)!.run(args));
      if (cleared) { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
      else if (this.text() !== null) await this.visited();
      return { text };
    } catch (e) { return { text: messageOf(e), bad: true }; }
  }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

const TOOLS = hostedTools(), BY_KEY = new Set(TOOLS.filter(t => t.inputSchema.properties.library).map(t => t.name));
const MAX_BODY = 300_000;
const OPEN = { "Access-Control-Allow-Origin": "*", "X-Content-Type-Options": "nosniff" };
const say = (body: object | null, status = 200) => new Response(body && JSON.stringify(body), { status, headers: { ...OPEN, ...(body && { "Content-Type": "application/json" }), "Cache-Control": "no-store" } });
const error = (code: number, message: string, status: number) => say({ jsonrpc: "2.0", id: null, error: { code, message } }, status);

/** The body as text, or null when it is longer than anything a tool needs. */
async function bodyOf(r: Request): Promise<string | null> {
  if (+(r.headers.get("Content-Length") ?? 0) > MAX_BODY) return null;
  const text = await r.text();
  return text.length > MAX_BODY ? null : text;
}

async function mcp(request: Request, env: Env, site: string): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...OPEN, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "*", "Access-Control-Max-Age": "86400" } });
  // a person who opens the address in a browser gets the page about it
  if (request.method === "GET" && request.headers.get("Accept")?.includes("text/html")) return Response.redirect(`${site}/docs/make-a-library/`, 302);
  if (request.method !== "POST") return new Response("Send MCP messages here with POST.\n", { status: 405, headers: { ...OPEN, Allow: "POST" } });
  const from = request.headers.get("CF-Connecting-IP") ?? "someone";
  const raw = await bodyOf(request);
  if (raw === null) return error(-32600, "The message is too long", 413);
  let m: Message;
  try { m = JSON.parse(raw) as Message; } catch { return say(NOT_JSON, 400); }

  const version = versionOf(m), header = request.headers.get("MCP-Protocol-Version");
  if (version !== undefined && header !== null && header !== version) return error(-32020, "The MCP-Protocol-Version header and the message don't agree", 400);

  const call = async (name: string, args: Record<string, unknown>): Promise<string | null> => {
    const t = TOOLS.find(t => t.name === name);
    if (!t) return null;
    if (!BY_KEY.has(name)) return (await env.CALLS.limit({ key: from })).success ? asText(await t.run(args)) : no("Too many calls at once. Wait a minute.");
    const start = name === "create_library" && args.library === undefined, key = start ? newKey() : String(args.library ?? "");
    if (!KEY.test(key)) return no("Give the library's key, as create_library gave it: lib_ and 32 letters.");
    const { success } = start ? await env.STARTS.limit({ key: from }) : await env.CALLS.limit({ key });
    if (!success) return no("Too many calls at once. Wait a minute.");
    const id = await idOf(key);
    // it throws when the work took longer than a call may
    const r = await env.LIBRARIES.getByName(id).run(name, args, key, id, site).catch(() => ({ text: "That didn't finish. Nothing was changed. Try a smaller step.", bad: true }));
    return r.bad ? no(r.text) : r.text;
  };
  const a = await answer(m, { tools: TOOLS, call, about: "Makes libraries of LEGO Technic robots and mechanisms that people open from a link in Robots Hub. Read the guide tool first." }) as { error?: { code: number } } | null;
  if (a === null) return new Response(null, { status: 202, headers: OPEN });
  // the version of 2026 wants these as HTTP errors too; the older ones only as a message
  const status = a.error?.code === -32022 ? 400 : a.error?.code === -32601 && version === MODERN ? 404 : 200;
  return say(a, status);
}

async function library(request: Request, env: Env, id: string): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { ...OPEN, Allow: "GET" } });
  const text = (await env.CALLS.limit({ key: `read ${request.headers.get("CF-Connecting-IP") ?? ""}` })).success ? await env.LIBRARIES.getByName(id).read() : undefined;
  if (text === undefined) return new Response("Too many at once. Wait a minute.\n", { status: 429, headers: OPEN });
  if (text === null) return new Response("There is no library here.\n", { status: 404, headers: OPEN });
  return new Response(request.method === "HEAD" ? null : text, { headers: { ...OPEN, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-cache", "X-Robots-Tag": "noindex" } });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url), id = url.pathname.match(/^\/l\/([a-z0-9]{24})\.json$/)?.[1];
    if (url.pathname === "/mcp" || url.pathname === "/mcp/") return mcp(request, env, url.hostname === "localhost" ? url.origin : `https://${url.host}`);
    if (id) return library(request, env, id);
    if (url.pathname.endsWith(".mp4") && request.method === "GET") {
      const headers = new Headers(request.headers); headers.delete("Range");
      return inParts(request, await env.ASSETS.fetch(new Request(request, { headers })));
    }
    return env.ASSETS.fetch(request);
  },
};
