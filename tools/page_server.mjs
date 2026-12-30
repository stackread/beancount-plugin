// Start and stop the server of a built page with a new Testbuch: tools/page_run_server.py.
// tools/check_page_run.mjs and tools/app_pictures.mjs import this file. It needs uv.
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

import { ROOT } from './page_build.mjs';

const SERVER = join(ROOT, 'tools', 'page_run_server.py');
const SERVER_START_MS = 180_000; // the first `uv run` can install the packages of the plugin

/**
 * Start the server of the page for `folder`. Gives the process and the URL with a token.
 * `options`: more arguments of tools/page_run_server.py, for example ['--today', '2026-12-01'].
 */
export async function startServer(folder, options = []) {
  const child = spawn(
    'uv', ['run', '--project', 'plugin', 'python', SERVER, folder, ...options],
    { cwd: ROOT, stdio: ['pipe', 'pipe', 'inherit'] });
  const lines = createInterface({ input: child.stdout });
  const url = await new Promise((done, refuse) => {
    const timer = setTimeout(
      () => refuse(new Error(`no URL after ${SERVER_START_MS / 1000} s`)), SERVER_START_MS);
    lines.once('line', (line) => { clearTimeout(timer); done(line.trim()); });
    child.once('error', (error) => { clearTimeout(timer); refuse(error); });
    child.once('exit', (code) => { clearTimeout(timer); refuse(new Error(`exit code ${code}`)); });
  }).catch((error) => {
    child.kill();
    throw error;
  });
  return { child, url };
}

/** Stop the server: it ends when its stdin closes. */
export async function stopServer(child) {
  if (child.exitCode !== null) return;
  const ended = new Promise((done) => child.once('exit', done));
  child.stdin.end();
  const timer = setTimeout(() => child.kill(), 10_000);
  await ended;
  clearTimeout(timer);
}
