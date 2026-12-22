import { messageOf, type Tool } from "./tools";

/**
 * The part of the Model Context Protocol that a server with only tools needs.
 * The version of July 2026 has no handshake: every request says what it speaks.
 * The ones before it start with "initialize". Both are answered, and nothing is
 * remembered between requests either way.
 */
export const MODERN = "2026-07-28";
export const OLDER = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export interface Message { id?: string | number | null; method?: string; params?: Record<string, unknown> }
export interface Server {
  tools: Tool[]; about: string;
  /** The tool's answer as text; null when there is no such tool. */
  call(name: string, args: Record<string, unknown>): Promise<string | null>;
}
const NAME = { name: "robots-hub", title: "Robots Hub", version: "1.1.0" };
const META = "io.modelcontextprotocol/";
export const NOT_JSON = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Not JSON" } };

export const versionOf = (m: Message) => (m.params?._meta as Record<string, unknown> | undefined)?.[`${META}protocolVersion`];

/** The answer to one message; null for a notification, which gets none. */
export async function answer(m: Message, s: Server): Promise<object | null> {
  if (typeof m !== "object" || m === null || Array.isArray(m) || typeof m.method !== "string") return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Not a request" } };
  if (m.id === undefined || m.id === null) return null;
  const { id, method, params = {} } = m, version = versionOf(m), modern = version !== undefined && !OLDER.includes(String(version));
  const fail = (code: number, message: string, data?: object) => ({ jsonrpc: "2.0", id, error: { code, message, ...(data && { data }) } });
  if (modern && version !== MODERN) return fail(-32022, "Unsupported protocol version", { supported: [MODERN, ...OLDER], requested: version });
  // what doesn't change between visits may be kept for an hour
  const ok = (result: object, keep = false) => ({ jsonrpc: "2.0", id, result: { ...result, ...(modern && { resultType: "complete", ...(keep && { ttlMs: 3_600_000, cacheScope: "public" }) }) } });
  switch (method) {
    case "server/discover": return ok({ supportedVersions: [MODERN, ...OLDER], capabilities: { tools: {} }, instructions: s.about, _meta: { [`${META}serverInfo`]: NAME } }, true);
    case "initialize": return ok({ protocolVersion: OLDER.includes(String(params.protocolVersion)) ? params.protocolVersion : OLDER[0], capabilities: { tools: {} }, serverInfo: NAME, instructions: s.about });
    case "ping": return ok({});
    case "tools/list": return ok({ tools: s.tools.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.reads, destructiveHint: !!t.removes, openWorldHint: false } })) }, true);
    case "tools/call": {
      const args = params.arguments ?? {};
      if (typeof args !== "object" || Array.isArray(args)) return fail(-32602, "The arguments should be an object");
      try {
        const text = await s.call(String(params.name), args as Record<string, unknown>);
        return text === null ? fail(-32602, `There is no tool “${String(params.name)}”`) : ok({ content: [{ type: "text", text }] });
      } catch (e) { return ok({ content: [{ type: "text", text: messageOf(e) }], isError: true }); }
    }
    default: return fail(-32601, `Unknown method ${method}`);
  }
}
