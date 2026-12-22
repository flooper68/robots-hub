// Types for the site and the app, and the app's tests, side by side.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const run = (name, cwd, args, command = 'bunx') => new Promise(done => {
  let out = '';
  const p = spawn(command, args, { cwd });
  p.stdout.on('data', d => { out += d; });
  p.stderr.on('data', d => { out += d; });
  p.on('exit', code => { console.log(`${code ? 'FAILED' : 'ok'}: ${name}\n${out.trim()}\n`); done(code ?? 1); });
});
const codes = await Promise.all([run('site', root, ['astro', 'check']), run('app', `${root}app`, ['tsc', '--noEmit']), run('app tests', `${root}app`, ['run', 'test'], 'bun')]);
process.exit(codes.some(Boolean) ? 1 : 0);
