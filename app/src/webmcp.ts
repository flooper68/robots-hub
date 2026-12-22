import { asText, messageOf, no, packedLink, S, tool, toolsFor, type Obj, type Tool } from "../agent/tools";
import { toast } from "./components/Toasts";
import { newLibrary } from "./plans/file";
import type { Plan } from "./plans/plan";
import { setSiteTools } from "./sitetools";
import { allPlans, deletePlan, dropCode, savePlan, withCode } from "./plans/store";

/**
 * WebMCP: the open page offers its tools to an agent in the browser. They work on
 * your own plans and mechanisms, in this browser, and the page shows what changes.
 * https://webmachinelearning.github.io/webmcp/
 */
interface Hints { readOnlyHint: boolean; untrustedContentHint: boolean; consequentialHint: boolean }
interface Offer { name: string; description: string; inputSchema: object; annotations: Hints; execute(input: unknown): Promise<string> }
interface Register { registerTool(t: Offer | object): Promise<void> | void }

// oldest first, so a new one doesn't change the numbers of the others
const mine = () => [...allPlans()].sort((a, b) => a.created - b.created).map(withCode);
/** Bring it on screen, unless some view of it is there already. */
function show(p: Plan) { if (!location.hash.includes(p.id)) location.hash = `#/edit/${p.id}`; }

export const pageTools = (): Tool[] => toolsFor({
  kind: "page",
  open: () => ({ info: newLibrary("My library"), plans: mine() }),
  save(_, _l, { changed, removed }) {
    if (removed) {
      const back = deletePlan(removed.id);
      if (location.hash.includes(removed.id)) location.hash = removed.mech ? "#/mechanisms" : "#/build";
      toast(`An agent deleted “${removed.name}”.`, { undo: back });
    }
    if (!changed) return;
    dropCode(changed); // its programs already have what was typed in the code editor
    if (!savePlan(changed)) no("This browser has no room to save it.");
    show(changed);
  },
  own: () => [
    tool("open", "Show a robot or mechanism on the person's screen.", { item: { description: "Its name, or its number in the list, from 1" } }, ["item"], a => {
      const all = mine(), p = all.find(p => p.name.toLowerCase() === String(a.item).toLowerCase()) ?? all[Number(a.item) - 1] ?? no(`There is no “${a.item}” here.`);
      show(p);
      return { open: p.name };
    }, "reads"),
    tool("link", "A link that opens some of these for other people, as a library. Everything is in the link itself.", {
      name: S("The library's name"), by: S("Who made it, if they want that shown. Ask; don't guess"), about: S("What it is about"), items: { type: "array", items: { type: "string" }, description: "The names of what goes in. Left out: everything" },
    }, ["name"], async a => {
      const all = mine(), names = a.items as string[] | undefined;
      const plans = names ? names.map(n => all.find(p => p.name.toLowerCase() === n.toLowerCase()) ?? no(`There is no “${n}” here. There is: ${all.map(p => p.name).join(", ")}.`)) : all;
      return { items: plans.map(p => p.name), ...await packedLink(newLibrary(String(a.name), String(a.by ?? ""), String(a.about ?? "")), plans, `${location.origin}/app/`) };
    }, "reads"),
  ],
});

let offered = false;
/** The names moved between drafts: the newest one first, then the one browsers have now. */
function place(): { to: Register; nested: boolean } | null {
  const w = window as unknown as { toolManager?: Register }, d = document as unknown as { modelContext?: Register }, n = navigator as unknown as { modelContext?: Register };
  if (typeof w.toolManager?.registerTool === "function") return { to: w.toolManager, nested: true };
  const to = [d.modelContext, n.modelContext].find(x => typeof x?.registerTool === "function");
  return to ? { to, nested: false } : null;
}
export async function offerTools() {
  const at = place();
  if (!at || offered) return;
  offered = true;
  let ready = 0;
  for (const t of pageTools()) {
    const says = { description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: t.reads, untrustedContentHint: t.name === "show", consequentialHint: !!t.removes } };
    const execute = async (input: unknown) => {
      try { return asText(await t.run((typeof input === "string" ? JSON.parse(input || "{}") : input ?? {}) as Obj)); } catch (e) { return `That didn't work. ${messageOf(e)}`; }
    };
    try { await at.to.registerTool(at.nested ? { name: t.name, naturalLanguageProperties: { ...says, outputSchema: { type: "string" } }, execute } : { name: t.name, ...says, execute }); ready++; }
    catch (e) { console.warn(`This browser didn't take the tool “${t.name}”.`, e); }
  }
  setSiteTools(ready);
}
