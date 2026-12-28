// Types for the site and the app, and the app's tests, side by side. On GitHub's machine, which has four cores and nothing
// else to do, the test files run in three groups at the same time: one after the other they take about as long as a job may.
import { spawn } from 'node:child_process';
import { globSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const run = (name, cwd, args, command = 'bunx') => new Promise(done => {
  let out = '';
  const p = spawn(command, args, { cwd });
  p.stdout.on('data', d => { out += d; });
  p.stderr.on('data', d => { out += d; });
  p.on('exit', code => { console.log(`${code ? 'FAILED' : 'ok'}: ${name}\n${out.trim()}\n`); done(code ?? 1); });
});
const app = `${root}app`;
/** The files that `bun test src agent` finds, dealt out like cards, so that each group gets about as many and as long ones. */
const groups = n => {
  const files = globSync('{src,agent}/**/*{.,_}{test,spec}.{ts,tsx,js,jsx,mjs,cjs}', { cwd: app, exclude: f => f.includes('node_modules') }).sort((a, b) => statSync(`${app}/${b}`).size - statSync(`${app}/${a}`).size);
  return Array.from({ length: n }, (_, k) => files.filter((_, i) => i % n === k).map(f => `./${f}`));
};
const tests = process.env.CI
  ? groups(3).map((files, k) => run(`app tests, group ${k + 1} of 3: ${files.length} files`, app, ['test', ...files, '--timeout', '60000'], 'bun'))
  : [run('app tests', app, ['run', 'test'], 'bun')];
const codes = await Promise.all([run('site', root, ['astro', 'check']), run('app', app, ['tsc', '--noEmit']), ...tests]);
process.exit(codes.some(Boolean) ? 1 : 0);
