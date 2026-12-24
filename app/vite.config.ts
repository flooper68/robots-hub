import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { licences } from "./licences";
import { loader } from "./loader";

/** The agents' guide is a text file that the page needs as text. */
const markdown = { name: "markdown-text", transform: (code: string, id: string) => (id.endsWith(".md") ? { code: `export default ${JSON.stringify(code)}`, map: null } : undefined) };

/** The lessons' videos belong to the site. In development their first pictures and captions are shown here too. */
const videos: Plugin = { name: "videos", configureServer: s => { s.middlewares.use("/videos", (q, r, next) => {
  const name = /^\/([\w-]+\.(jpg|vtt|mp4))$/.exec((q.url ?? "").split("?")[0]), file = name && fileURLToPath(new URL(`../public/videos/${name[1]}`, import.meta.url));
  if (!file || !existsSync(file)) return next();
  r.setHeader("Content-Type", { jpg: "image/jpeg", vtt: "text/vtt", mp4: "video/mp4" }[name[2]]!); r.end(readFileSync(file));
}); } };

export default defineConfig({
  // the site serves the app at /app/; the same in development
  base: "/app/",
  plugins: [markdown, react(), licences(), loader(), videos],
  // hash routing: no HTML fallback, so a missing file is a real 404 (LDrawLoader relies on that)
  appType: "mpa",
  server: { port: 4322, strictPort: true },
});
