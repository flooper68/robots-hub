// Builds the agents' tools: one file that runs with plain Node (bun agent/build.mjs <folder>),
// and the site's Worker with the same tools, into .worker/ at the root.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const out = process.argv[2] ?? fileURLToPath(new URL('../../dist/agent', import.meta.url));
mkdirSync(out, { recursive: true });
// the parts' code also draws them; nothing is drawn here, so what only draws is left out
const DRAWS = /^(@react-three\/|react-dom|three-stdlib|@dimforge\/|monaco-editor)/;
const worker = fileURLToPath(new URL('../../.worker', import.meta.url));
const build = (entry, naming, outdir, more) => Bun.build({
  entrypoints: [fileURLToPath(new URL(entry, import.meta.url))], minify: true, naming, outdir, ...more,
  define: { 'import.meta.env.DEV': 'false', 'import.meta.env.BASE_URL': '"/app/"', 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'no-drawing', setup(b) {
    b.onResolve({ filter: DRAWS }, a => ({ path: a.path, namespace: 'undrawn' }));
    // a CommonJS proxy answers to any name that is imported from it
    b.onLoad({ filter: /.*/, namespace: 'undrawn' }, () => ({ loader: 'js', contents: 'const f = () => undefined; module.exports = new Proxy(f, { get: (_, k) => k === "__esModule" ? false : f });' }));
  } }],
});
const done = await Promise.all([
  build('cli.ts', 'robots-hub.mjs', out, { target: 'node',
    banner: '#!/usr/bin/env node\n// Robots Hub: makes libraries of robots and mechanisms. MIT licence. Source: https://github.com/flooper68/robots-hub\n// Contains three.js and React (MIT).', }),
  build('worker.ts', 'index.js', worker, { target: 'browser', external: ['cloudflare:workers'] }),
]);
for (const r of done) if (!r.success) { console.error(r.logs.join('\n')); process.exit(1); }
const { guideFor } = await import('./tools.ts');
writeFileSync(`${out}/guide.md`, guideFor('local', readFileSync(new URL('guide.md', import.meta.url), 'utf8')));
const kb = f => `${Math.round(statSync(f).size / 1024)} KB`;
console.log(`agent tool: ${kb(`${out}/robots-hub.mjs`)}, worker: ${kb(`${worker}/index.js`)}`);
