import { useSyncExternalStore } from "react";

/** How many tools this browser took from the page (webmcp.ts); 0 where it has no WebMCP. */
let ready = 0;
const subs = new Set<() => void>();
export function setSiteTools(n: number) { ready = n; subs.forEach(f => f()); }
export const useSiteTools = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => ready);
/** Does this browser have a place for a page's tools? */
export const hasSiteTools = () => "toolManager" in window || "modelContext" in document || "modelContext" in navigator;
