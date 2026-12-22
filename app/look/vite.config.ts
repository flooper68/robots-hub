import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
/** The page scripts/look.ts takes its pictures from: built once, so nobody's half-written model can break it. */
export default defineConfig({ root: new URL(".", import.meta.url).pathname, base: "/", publicDir: false, plugins: [react()], logLevel: "warn", build: { outDir: "../node_modules/.look", emptyOutDir: true, chunkSizeWarningLimit: 9000 } });
