// Check that each page of the built page "Haushaltsbuch" opens without an error (ticket #490,
// spec #455, Q15).
//
// The other checks do not open the built page in a browser. So a change of the build can break a
// page and each other check passes. This script opens the page as the end user does: the HTTP
// server of the MCP server (plugin/mcp/beancount_mcp/webui.py) serves it with a new Testbuch, and
// Chromium opens each link of the side menu (plugin/ui/src/app/menu.ts).
//
// Usage, from any directory:
//   node tools/check_page_run.mjs
//       build the page into a temporary folder (vite build --mode page) and open its pages
//   node tools/check_page_run.mjs <folder of a built page>
//       open the pages of this folder, without a build
//
// The script fails when a page:
//   - writes an error to the console, or throws an error,
//   - starts a request that fails or gets a status of 400 or more,
//   - shows "Seite nicht gefunden", the empty state "Noch kein Buch" or an error state,
//   - still shows its skeleton, shows no heading or has open requests after 30 seconds.
// It also fails in these cases:
//   - the start page has a status of 400 or more,
//   - the side menu has no link, or fewer links than plugin/ui/src/app/menu.ts (only with a build),
//   - a click on a link of the side menu does not open the address of the link.
// The message names the page, and the request or the text.
//
// The script needs:
//   - plugin/ui/node_modules with Playwright and its Chromium (dev/README.md, section "Tests").
//     tools/check.sh runs npm ci before it.
//   - uv: tools/page_run_server.py starts the server of the page with the Testbuch.
// It writes nothing into plugin/mcp/beancount_mcp/webui/ and reads no book of the developer.
//
// Exit code 0: each page opens without an error. 1: a page has an error, or the build, the server
// or Chromium did not start. 2: usage error.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UI = join(ROOT, 'plugin', 'ui');
const VITE = join(UI, 'node_modules', 'vite', 'bin', 'vite.js');
const MENU = join(UI, 'src', 'app', 'menu.ts');
const SERVER = join(ROOT, 'tools', 'page_run_server.py');
const SETUP = 'Run "npm ci" and then "npx playwright install chromium" in plugin/ui '
  + '(dev/README.md, section "Tests").';

const SERVER_START_MS = 180_000; // the first `uv run` can install the packages of the plugin
const PAGE_MS = 30_000;
const QUIET_MS = 500;

/** The links of the side menu. The side menu has the accessible name "Navigation" (PT-11). */
const MENU_LINKS = 'nav[aria-label="Navigation"] a[href^="#"]';
const NOT_FOUND = 'Seite nicht gefunden';
const NO_BOOK = 'Noch kein Buch';

function fail(message) {
  console.error(message);
  return 1;
}

/** Build the page of this repository into `out`. True when the build passed. */
function build(out) {
  if (!existsSync(VITE)) {
    console.error('Vite is not installed in plugin/ui/node_modules. Run: npm --prefix plugin/ui ci');
    return false;
  }
  console.log(`Build of the page into ${out}`);
  // The working directory is plugin/ui: vite.config.ts names its inputs relative to it.
  const result = spawnSync(
    process.execPath,
    [VITE, 'build', '--mode', 'page', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'],
    { cwd: UI, stdio: 'inherit' });
  if (result.status !== 0) console.error('The build of the page failed. The output of Vite is above.');
  return result.status === 0;
}

/** The number of links in plugin/ui/src/app/menu.ts: each link has one key `hash`. */
function menuLinkCount() {
  return (readFileSync(MENU, 'utf8').match(/\bhash:/g) ?? []).length;
}

/** Start the server of the page for `folder`. Gives the process and the URL with a token. */
async function startServer(folder) {
  const child = spawn(
    'uv', ['run', '--project', 'plugin', 'python', SERVER, folder],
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
async function stopServer(child) {
  if (child.exitCode !== null) return;
  const ended = new Promise((done) => child.once('exit', done));
  child.stdin.end();
  const timer = setTimeout(() => child.kill(), 10_000);
  await ended;
  clearTimeout(timer);
}

/**
 * Open each link of the side menu. Gives the problems of each page: [{ page, problems }].
 * `log` gets one line for each opened page.
 */
async function openPages(browser, url, expectedLinks, log) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'de-AT' });
  const page = await context.newPage();
  const origin = new URL(url).origin;

  // The problems of the page that is open now, and the state of the network.
  let problems = [];
  let pending = 0;
  let lastActivity = Date.now();
  const path = (address) => (address.startsWith(origin) ? address.slice(origin.length) : address);
  page.on('console', (message) => {
    // The handler of the response names a failed request with its address.
    if (message.type() !== 'error' || message.text().startsWith('Failed to load resource')) return;
    problems.push(`console error: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`uncaught error: ${error.message}`));
  page.on('request', () => { pending += 1; lastActivity = Date.now(); });
  page.on('requestfinished', () => { pending -= 1; lastActivity = Date.now(); });
  page.on('requestfailed', (request) => {
    pending -= 1;
    lastActivity = Date.now();
    problems.push(`request failed: ${request.method()} ${path(request.url())} (${request.failure()?.errorText ?? 'no reason'})`);
  });
  page.on('response', (response) => {
    if (response.status() >= 400) {
      problems.push(`request with status ${response.status()}: ${response.request().method()} ${path(response.url())}`);
    }
  });

  /** Wait until the page shows its content and the network is quiet. Then read its state. */
  const settle = async () => {
    const end = Date.now() + PAGE_MS;
    for (;;) {
      const state = await page.evaluate(() => ({
        busy: document.querySelectorAll('[aria-busy="true"]').length,
        heading: Boolean(document.querySelector('h1, h2')),
      }));
      const quiet = pending === 0 && Date.now() - lastActivity >= QUIET_MS;
      if (quiet && state.busy === 0 && state.heading) break;
      if (Date.now() > end) {
        if (state.busy > 0) problems.push(`the page still shows its skeleton after ${PAGE_MS / 1000} s`);
        else if (!state.heading) problems.push(`the page shows no heading after ${PAGE_MS / 1000} s`);
        else problems.push(`the requests of the page do not end within ${PAGE_MS / 1000} s`);
        break;
      }
      await page.waitForTimeout(100);
    }
    const shown = await page.evaluate(({ notFound, noBook }) => {
      const headings = [...document.querySelectorAll('h1, h2')].map((h) => h.textContent.trim());
      const errors = [...document.querySelectorAll('.euiEmptyPrompt.euiPanel--danger, .euiCallOut--danger')]
        .map((element) => (element.querySelector('h1, h2, h3, .euiCallOutHeader__title, .euiTitle') ?? element)
          .textContent.trim().slice(0, 120));
      return {
        notFound: headings.includes(notFound),
        noBook: headings.includes(noBook),
        errors,
      };
    }, { notFound: NOT_FOUND, noBook: NO_BOOK });
    if (shown.notFound) problems.push(`the page shows "${NOT_FOUND}"`);
    if (shown.noBook) problems.push(`the page shows "${NO_BOOK}": it does not read the Testbuch`);
    for (const title of shown.errors) problems.push(`the page shows an error state: "${title}"`);
  };

  const results = [];
  const finish = (name) => {
    results.push({ page: name, problems });
    log(`  ${problems.length === 0 ? 'ok  ' : 'FAIL'}  ${name}`);
    problems = [];
  };

  try {
    // The URL has a token. The server answers it with a redirect to the start page.
    const response = await page.goto(url, { waitUntil: 'load', timeout: PAGE_MS });
    if (response && !response.ok()) problems.push(`the start page has the status ${response.status()}`);
    await settle();
    const links = await page.$$eval(MENU_LINKS, (anchors) => anchors.map((a) => ({
      label: a.textContent.trim(),
      hash: a.getAttribute('href'),
    })));
    if (links.length === 0) problems.push('the side menu has no link (nav with the name "Navigation")');
    if (links.length < expectedLinks) {
      problems.push(`the side menu shows ${links.length} links, plugin/ui/src/app/menu.ts has ${expectedLinks}`);
    }
    finish('start page (/)');

    for (const [index, link] of links.entries()) {
      // A click on the link, as the end user does. The app follows the hash of the address.
      await page.locator(MENU_LINKS).nth(index).click();
      lastActivity = Date.now();
      await page.waitForFunction((hash) => window.location.hash === hash, link.hash, { timeout: PAGE_MS })
        .catch(() => problems.push(`the link does not open the address ${link.hash}`));
      await settle();
      finish(`${link.label} (${link.hash})`);
    }
  } finally {
    await context.close();
  }
  return results;
}

async function run(folder, expectedLinks) {
  if (!existsSync(join(folder, 'index.html'))) {
    return fail(`${folder} has no index.html. Give the folder of a built page.`);
  }
  let chromium;
  try {
    ({ chromium } = createRequire(join(UI, 'package.json'))('playwright'));
  } catch {
    return fail(`Playwright is not installed in plugin/ui/node_modules. ${SETUP}`);
  }
  let browser;
  try {
    browser = await chromium.launch();
  } catch (error) {
    return fail(`Chromium of Playwright does not start: ${error.message.split('\n')[0]}. ${SETUP}`);
  }
  let server;
  try {
    try {
      server = await startServer(folder);
    } catch (error) {
      return fail(`The server of the page did not start (tools/page_run_server.py): ${error.message}. `
        + 'The script needs uv. The output of the server is above.');
    }
    console.log(`Pages of ${folder}, with a new Testbuch:`);
    const results = await openPages(browser, server.url, expectedLinks, (line) => console.log(line));
    const failed = results.filter((result) => result.problems.length > 0);
    if (failed.length === 0) {
      console.log(`Each of the ${results.length} pages opens without an error.`);
      return 0;
    }
    console.error(`${failed.length} of ${results.length} pages of the built page have an error:`);
    for (const result of failed) {
      console.error(`  ${result.page}`);
      for (const problem of result.problems) console.error(`    ${problem}`);
    }
    return 1;
  } catch (error) {
    return fail(`The check stopped with an error: ${error.message}`);
  } finally {
    await browser.close();
    if (server) await stopServer(server.child);
  }
}

async function buildAndRun() {
  const out = mkdtempSync(join(tmpdir(), 'page-run-'));
  try {
    if (!build(out)) return 1;
    return await run(out, menuLinkCount());
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
if (args.length === 0) {
  process.exit(await buildAndRun());
} else if (args.length === 1 && !args[0].startsWith('-')) {
  process.exit(await run(resolve(args[0]), 0));
} else {
  console.error('Usage: node tools/check_page_run.mjs [<folder of a built page>]');
  process.exit(2);
}
