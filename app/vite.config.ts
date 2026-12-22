import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { licences } from "./licences";
import { loader } from "./loader";

export default defineConfig({
  // the site serves the app at /app/; the same in development
  base: "/app/",
  plugins: [react(), licences(), loader()],
  // hash routing: no HTML fallback, so a missing file is a real 404 (LDrawLoader relies on that)
  appType: "mpa",
  server: { port: 4322, strictPort: true },
});
