/**
 * The credits tables, read at build time from the files they describe: the LDraw
 * headers in app/public/ldraw and the installed packages in app/node_modules.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const APP = join(process.cwd(), 'app');
const PARTS = join(APP, 'public/ldraw');

export interface LdrawFile { file: string; name: string; author: string; licence: string; changed: boolean }
export interface LdrawPart extends LdrawFile { number: string; href: string; files: number }
export interface Author { name: string; parts: number; files: number }

function header(section: string): LdrawFile {
  const lines = section.split(/\r?\n/);
  const file = lines[0].trim().toLowerCase();
  const field = (key: string) => lines.find(l => l.startsWith(`0 ${key} `))?.slice(key.length + 3).trim();
  const author = field('Author:'), licence = field('!LICENSE');
  if (!author || !licence) throw new Error(`${file} has no author or licence line`);
  return { file, name: lines[1].replace(/^0\s*/, '').trim(), author, licence: licence.replace(/\s*:\s*see CAreadme\.txt$/, ''), changed: lines.some(l => l.startsWith('0 // Changed for Robots Hub')) };
}

function readLdraw() {
  const parts: LdrawPart[] = [];
  const files = new Map<string, LdrawFile>();
  for (const f of readdirSync(PARTS).filter(f => f.endsWith('.mpd')).sort(new Intl.Collator('en', { numeric: true }).compare)) {
    const sections = readFileSync(join(PARTS, f), 'utf8').split(/^0 FILE /m).slice(1).map(header);
    for (const s of sections) files.set(s.file, s);
    const number = f.replace(/\.mpd$/, '');
    parts.push({ ...sections[0], number, href: `https://library.ldraw.org/parts/${number}.dat`, files: sections.length });
  }
  const authors = new Map<string, Author>();
  const of = (name: string) => authors.get(name) ?? authors.set(name, { name, parts: 0, files: 0 }).get(name)!;
  for (const f of files.values()) of(f.author).files++;
  for (const p of parts) of(p.author).parts++;
  const count = (list: Iterable<LdrawFile>) => {
    const out = new Map<string, number>();
    for (const f of list) out.set(f.licence, (out.get(f.licence) ?? 0) + 1);
    return [...out].sort((a, b) => b[1] - a[1]);
  };
  return {
    parts,
    files: files.size,
    authors: [...authors.values()].sort((a, b) => b.files - a.files || a.name.localeCompare(b.name)),
    partLicences: count(parts),
    fileLicences: count(files.values()),
    changed: [...files.values()].filter(f => f.changed),
    usingChanged: parts.filter(p => readFileSync(join(PARTS, `${p.number}.mpd`), 'utf8').includes('0 // Changed for Robots Hub')),
  };
}
export const ldraw = readLdraw();

/** Version and licence of a package the app installs, as its own package.json states them. */
export function installed(name: string, root = APP): { version: string; licence: string } {
  const pkg = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf8'));
  return { version: pkg.version, licence: pkg.license };
}
/** Version of a Python wheel in app/vendor/pyodide, from its file name. */
export function wheel(name: string) {
  const file = readdirSync(join(APP, 'vendor/pyodide')).find(f => f.startsWith(`${name}-`));
  if (!file) throw new Error(`${name} is not in app/vendor/pyodide`);
  return file.split('-')[1];
}
