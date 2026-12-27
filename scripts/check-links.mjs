// Fails when a built page links to a file or #anchor that isn't in dist/, or to an app screen that doesn't exist.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const site = 'https://robots.flooper.me';
// the app's own files are checked by its bundler; its hash routes are listed here
const robots = readdirSync(new URL('../app/src/projects', import.meta.url)).filter(f => f.endsWith('.ts')).map(f => f.slice(0, -3)).join('|');
const APP_ROUTES = new RegExp(String.raw`^#\/(build(\/(${robots}))?|robot\/(${robots})|course(\/[a-z0-9-]+)?|code\/([A-Z]+0[1-9]|(${robots})-[1-9]|rc-[a-z0-9-]+)|program|play\/\d+|mechanisms(\/[a-z0-9]+)?|parts(\/checklist)?|libraries|controller|anatomy|audit)$`);

const pages = readdirSync(dist, { recursive: true }).map(String).filter(f => f.endsWith('.html') && !f.startsWith('app/'));
const idsOf = new Map();
const ids = file => {
  if (!idsOf.has(file)) idsOf.set(file, new Set([...readFileSync(file, 'utf8').matchAll(/\sid="([^"]+)"/g)].map(m => m[1])));
  return idsOf.get(file);
};
const fileFor = path => {
  const f = join(dist, decodeURIComponent(path));
  if (existsSync(f) && statSync(f).isDirectory()) return existsSync(join(f, 'index.html')) ? join(f, 'index.html') : null;
  return existsSync(f) ? f : null;
};

const broken = [];
let checked = 0;
for (const page of pages) {
  const html = readFileSync(join(dist, page), 'utf8');
  const base = new URL(page.replace(/index\.html$/, ''), `${site}/`);
  const refs = [...html.matchAll(/\s(?:href|src|content)="([^"]*)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
  for (const m of html.matchAll(/\ssrcset="([^"]*)"/g)) refs.push(...m[1].split(',').map(s => s.trim().split(/\s+/)[0]));
  for (const ref of refs) {
    const isLink = /^(\/|\.|#|https?:)/.test(ref);
    if (!isLink) continue;
    const url = new URL(ref, base);
    if (url.origin !== site) continue;
    checked++;
    const file = fileFor(url.pathname);
    if (!file) { broken.push(`${page}: ${ref} (no such file)`); continue; }
    if (file.endsWith('/index.html') && !url.pathname.endsWith('/') && !url.pathname.endsWith('.html')) broken.push(`${page}: ${ref} (missing the final slash)`);
    if (!url.hash) continue;
    if (url.pathname === '/app/') { if (!APP_ROUTES.test(url.hash)) broken.push(`${page}: ${ref} (no such app screen)`); }
    else if (!ids(file).has(decodeURIComponent(url.hash.slice(1)))) broken.push(`${page}: ${ref} (no such anchor)`);
  }
}
if (broken.length) { console.error(`Broken internal links:\n${[...new Set(broken)].map(b => `  ${b}`).join('\n')}`); process.exit(1); }
console.log(`links: ${checked} internal links on ${pages.length} pages are fine`);
