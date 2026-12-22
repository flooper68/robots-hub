// Runs the site and the app together. Open http://localhost:4321; /app/ is passed through to the app's server.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dev } from 'astro';
const root = fileURLToPath(new URL('..', import.meta.url));
const app = spawn('bun', ['run', 'dev'], { cwd: `${root}app`, stdio: 'inherit' });
// 'always' would answer the app's own addresses, such as /app/@vite/client, with a 404. The build still uses it.
const site = await dev({ root, trailingSlash: 'ignore' });
let stopping = false;
const stop = async code => {
  if (stopping) return;
  stopping = true;
  if (app.exitCode === null) app.kill('SIGTERM');
  await site.stop();
  process.exit(code);
};
app.on('exit', code => stop(code ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => stop(0));
