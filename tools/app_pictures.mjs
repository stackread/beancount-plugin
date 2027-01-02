#!/usr/bin/env node
// Make the pictures of the app "Haushaltsbuch" for the docs, from a new Testbuch (spec #598).
//
// Usage, from any directory:
//   node tools/app_pictures.mjs                  make each picture of the list PICTURES
//   node tools/app_pictures.mjs <name> [<name>]  make only these pictures
//   --out <folder>     write the PNG files into this folder, not into docs/images/. For a trial.
//   --built <folder>   use the build of the page in this folder, without a new build. For a trial.
//
// To add a picture, add one entry to PICTURES. Look at each picture before you commit it.
//
// The script builds the page into a temporary folder. It serves the page with
// tools/page_run_server.py: a temporary home folder and a new Testbuch. It writes nothing into
// plugin/mcp/beancount_mcp/webui/ and reads no book of the developer.
//
// No private data. The script writes no picture in these cases:
//   - the export of a local book exists (ui/src/data/local.json),
//   - a visible text of a page has a path of this computer, the name of the user or of the
//     computer, or the token of the server. The script first writes the path of the temporary home
//     folder as "~".
// This check reads the text and the form fields of the page. It does not read text that the page
// draws on a canvas or loads as an image. So a person must look at each picture.
// The script also writes no picture when a page has an error or does not finish to load, and when a
// file is larger than MAX_BYTES.
//
// The same figures in each run: the dates of the Testbuch come from TESTBUCH_DAY, and the clock of
// the browser stands at BROWSER_TIME. These values still move, because the server uses the real
// clock: "Letzte Änderung" on the page "Allgemein", and dates that a tool calculates from the
// current day, for example on the page "Daueraufträge". Do not show them in a picture.
//
// The script needs ui/node_modules with Playwright and its Chromium (dev/README.md, section
// "Tests"), uv, and the font Inter on the computer: the page uses it and does not hold it. With
// --out, a missing Inter gives only a warning.
//
// Exit code 0: each picture is written. 1: no picture is written. 2: usage error.
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, hostname, tmpdir, userInfo } from 'node:os';
import { join, relative, resolve } from 'node:path';

import { startChromium } from './chromium.mjs';
import { buildPage, ROOT, UI } from './page_build.mjs';
import { startServer, stopServer } from './page_server.mjs';

/** The rules for the picture app-rules: the Testbuch has none. The fields are those of the tool `add_rule`. */
const RULES = [
  { kind: 'payee', pattern: 'Bäckerei Exempel', account: 'Expenses:Nahrung:Lebensmittel-Drogerie' },
  { kind: 'payee', pattern: 'Apotheke Beispiel', account: 'Expenses:Gesundheit' },
  { kind: 'iban', pattern: 'AT61 1904 3002 3457 3201', account: 'Expenses:Wohnen:Energie:Strom' },
  { kind: 'text', pattern: 'Streamingdienst', account: 'Expenses:Kommunikation:Abos-Mitgliedschaften' },
];

/** The name of the draft for the picture app-plan-draft, as the menu shows it. */
const DRAFT = 'Schuldenfrei in 2 Jahren';

/**
 * The pictures. The docs show a picture with at most about 688 px (docs site) or 880 px (GitHub).
 * So keep the width of the picture near 768 px: from this width on, the app shows its side menu.
 *   name      the name of the PNG file, without ".png"
 *   hash      the address of the page (ui/src/app/menu.ts)
 *   viewport  the size of the window in px
 *   steps     optional: async (page) => …, clicks and inputs with the page of Playwright
 *   crop      optional: the part of the window, { x, y, width, height } in px or the CSS selector
 *             of one element. Without it, the picture is the full window.
 *   rules     optional: categorisation rules for the Testbuch, [{ kind, pattern, account }]
 *             (page_run_server.py, --rule).
 *   draft     optional: the name of a draft of a debt plan for the Testbuch (page_run_server.py,
 *             --draft). The menu shows each draft.
 * The pictures with the same rules and the same draft share one Testbuch.
 */
const PICTURES = [
  // README, and docs/guides/see-where-your-money-goes.md, step 4: the spending of each month. The Testbuch has no
  // plan, so the page has the callout „Noch kein Budget“ and the chart has no budget line (spec #453).
  // It ends just below the panel of the chart.
  { name: 'app-yearly-report', hash: '#bericht/ausgaben', viewport: { width: 768, height: 760 },
    crop: { x: 0, y: 0, width: 768, height: 676 } },
  // docs/guides/see-where-your-money-goes.md, step 2: the menu, the button of the period, the chart of „Übersicht“,
  // the two tabs and the first rows of the month table (spec #454). It ends below the first row of „Fixkosten“.
  { name: 'app-overview', hash: '#budget/uebersicht', viewport: { width: 768, height: 1200 },
    crop: { x: 0, y: 0, width: 768, height: 1167 } },
  // docs/guides/see-where-your-money-goes.md, step 5: an account of „Kontenplan“ with its entries beside it, without
  // the menu. The entries stand beside the accounts only in a window of 992 px or more.
  { name: 'app-accounts', hash: '#konten/kontenplan', viewport: { width: 1100, height: 960 },
    steps: async (page) => {
      await page.locator('main').getByRole('link', { name: 'Giro', exact: true }).click();
      await page.mouse.move(0, 0); // else the row under the pointer has a colour too
    },
    crop: { x: 256, y: 56, width: 836, height: 904 } },
  // docs/guides/see-the-key-figures-of-your-book.md, step 2: the chart and the first cards of „Kennzahlen“.
  { name: 'app-key-figures', hash: '#berichte/kennzahlen', viewport: { width: 768, height: 1000 },
    crop: { x: 0, y: 0, width: 768, height: 909 } },
  // guides/let-the-plugin-remember-your-categories.md, "See your rules in the app": the list with RULES.
  { name: 'app-rules', hash: '#regeln', viewport: { width: 1080, height: 680 }, rules: RULES },
  // docs/guides/create-a-plan-to-pay-off-debts.md, "Write to Claude in the app", step 1: the empty form „Neuer Plan“.
  { name: 'app-new-plan', hash: '#plan/neu', viewport: { width: 768, height: 720 } },
  // docs/guides/create-a-plan-to-pay-off-debts.md, step 5: a draft with „Plan freigeben“ at the top, the proposal of
  // Claude and the field for a message.
  { name: 'app-plan-draft', hash: '#plan/neu', viewport: { width: 1080, height: 1000 }, draft: DRAFT,
    steps: async (page) => {
      await page.getByRole('link', { name: DRAFT }).click();
      await page.mouse.move(0, 0);
    } },
];

const LOCAL_BOOK = join(UI, 'src', 'data', 'local.json');
const IMAGES = join(ROOT, 'docs', 'images');
const TESTBUCH_DAY = '2026-12-01'; // the last transaction of the Testbuch is on 2026-11-30
const BROWSER_TIME = '2026-11-30T12:00:00+01:00'; // no message about an old last transaction
const SCALE = 2; // pixels of the PNG for each px
const MAX_BYTES = 400_000;
const PAGE_MS = 30_000;

/** An error that the user of the script can repair: the script prints only its message. */
class Stop extends Error {}

/** The texts that no picture shows: [{ what, pattern }]. */
function privateTexts(token) {
  const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const word = (text) => new RegExp(`(?<![\\p{L}\\p{N}])${literal(text)}(?![\\p{L}\\p{N}])`, 'u');
  const found = [
    { what: 'a path of this computer', pattern: /(?<![\p{L}\p{N}])(?:[A-Z]:\\|\/(?:home|Users|root|tmp|var|private|opt|mnt|workspace)\/)/u },
    { what: 'the home folder', pattern: word(homedir()) },
  ];
  const names = [['the name of the user', userInfo().username], ['the name of the computer', hostname()]];
  // A name of 1 or 2 letters is also a part of normal text.
  for (const [what, name] of names) if (name.length > 2) found.push({ what, pattern: word(name) });
  if (token) found.push({ what: 'the token of the server', pattern: new RegExp(literal(token)) });
  return found;
}

/** Wait until the page shows its content: no skeleton, each icon and font, no open request. */
async function settle(page, name) {
  await page.waitForLoadState('networkidle', { timeout: PAGE_MS });
  await page.waitForFunction(() => document.querySelector('h1, h2')
    && !document.querySelector('[aria-busy="true"], svg[data-is-loading]')
    && document.fonts.status === 'loaded', undefined, { timeout: PAGE_MS })
    .catch(() => { throw new Stop(`${name}: the page does not finish to load after ${PAGE_MS / 1000} s.`); });
  await page.waitForTimeout(700); // the charts finish their first render
}

/** The cookies of the page. The token of the URL works one time, so the pictures share them. */
async function signIn(browser, url) {
  const context = await browser.newContext();
  try {
    await (await context.newPage()).goto(url, { timeout: PAGE_MS });
    return await context.storageState();
  } finally {
    await context.close();
  }
}

/** Make one picture. Gives its PNG. */
async function takePicture(browser, { url, storageState, home, needsInter }, picture) {
  const { name, hash, viewport, steps, crop } = picture;
  const context = await browser.newContext({
    storageState, viewport, deviceScaleFactor: SCALE, locale: 'de-AT', timezoneId: 'Europe/Vienna', colorScheme: 'light', reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.clock.setFixedTime(new Date(BROWSER_TIME));
    const response = await page.goto(`${new URL(url).origin}/${hash}`, { timeout: PAGE_MS });
    if (!response.ok()) throw new Stop(`${name}: the server answers with the status ${response.status()}.`);
    await settle(page, name);
    if (steps) {
      await steps(page);
      await settle(page, name);
    }

    const hasInter = await page.evaluate(() => {
      const context2d = document.createElement('canvas').getContext('2d');
      const width = (font) => { context2d.font = `40px ${font}`; return context2d.measureText('Übersicht mmm iii').width; };
      return width('Inter, monospace') !== width('monospace');
    });
    if (!hasInter) {
      const message = 'The font Inter is not installed on this computer, so the picture shows another font. '
        + 'Install it from https://rsms.me/inter/.';
      if (needsInter) throw new Stop(message);
      console.warn(message);
    }

    // The temporary home folder is "~" in the picture. Then read each text that a reader can see.
    const texts = await page.evaluate((folder) => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.data.includes(folder)) node.data = node.data.replaceAll(folder, '~');
      }
      const fields = [...document.querySelectorAll('input, textarea')].map((field) => `${field.value}\n${field.placeholder}`);
      return [document.body.innerText, ...fields].join('\n');
    }, home);
    const token = new URL(url).searchParams.get('token');
    for (const { what, pattern } of privateTexts(token)) {
      const line = texts.split('\n').find((text) => pattern.test(text));
      if (line !== undefined) throw new Stop(`${name}: the page shows ${what}: "${line.trim().slice(0, 120)}"`);
    }
    if (/Seite nicht gefunden|Noch kein Buch/.test(texts)) throw new Stop(`${name}: the address ${hash} shows no page with data.`);
    if (errors.length > 0) throw new Stop(`${name}: the page has an error: ${errors[0]}`);

    const options = { animations: 'disabled', caret: 'hide' };
    const png = typeof crop === 'string'
      ? await page.locator(crop).screenshot(options)
      : await page.screenshot({ ...options, ...(crop ? { clip: crop } : {}) });
    if (png.length > MAX_BYTES) throw new Stop(`${name}: the file has ${png.length} bytes. The limit is ${MAX_BYTES}. Make the picture smaller.`);
    return png;
  } finally {
    await context.close();
  }
}

/** The arguments of page_run_server.py for the content of the Testbuch of a picture. */
function testbuchArguments({ rules = [], draft }) {
  return [
    ...rules.flatMap(({ kind, pattern, account }) => ['--rule', kind, pattern, account]),
    ...(draft ? ['--draft', draft] : []),
  ];
}

async function makePictures(pictures, { out, built }) {
  if (existsSync(LOCAL_BOOK)) {
    throw new Stop(`${LOCAL_BOOK} exists. It is the export of a local book with real data. `
      + 'Move it out of the repository, then start the script again. The script made no picture.');
  }
  const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'app-pictures-')));
  let browser;
  let server;
  try {
    // Before the build, so that a missing part stops the script at once.
    browser = await startChromium().catch((error) => { throw new Stop(error.message); });
    const folder = built ?? join(temporary, 'page');
    if (!built && !buildPage(folder)) throw new Stop('The script made no picture.');
    // Write the files only when each picture passed.
    const files = [];
    const groups = new Map(); // the pictures of each Testbuch
    for (const picture of pictures) {
      const key = JSON.stringify(testbuchArguments(picture));
      groups.set(key, [...(groups.get(key) ?? []), picture]);
    }
    for (const [index, group] of [...groups.values()].entries()) {
      const home = join(temporary, `testbuch-${index}`, 'home');
      mkdirSync(home, { recursive: true });
      server = await startServer(folder, ['--home', home, '--today', TESTBUCH_DAY, ...testbuchArguments(group[0])]).catch((error) => {
        throw new Stop(`The server of the page did not start (tools/page_run_server.py): ${error.message}. The script needs uv.`);
      });
      const session = { url: server.url, storageState: await signIn(browser, server.url), home, needsInter: !out };
      for (const picture of group) {
        files.push([join(out ?? IMAGES, `${picture.name}.png`), await takePicture(browser, session, picture)]);
      }
      await stopServer(server.child);
      server = undefined;
    }
    mkdirSync(out ?? IMAGES, { recursive: true });
    for (const [file, png] of files) {
      writeFileSync(file, png);
      // The size of the picture is in the header of the PNG.
      const size = `${png.readUInt32BE(16) / SCALE} × ${png.readUInt32BE(20) / SCALE} px`;
      console.log(`${relative(process.cwd(), file)}: ${size}, ${Math.round(png.length / 1000)} KB`);
    }
    console.log('Look at each picture before you commit it: no path, no name of a person, no real data.');
  } finally {
    await browser?.close();
    if (server) await stopServer(server.child);
    rmSync(temporary, { recursive: true, force: true });
  }
}

function usage(message) {
  if (message) console.error(message);
  console.error('Usage: node tools/app_pictures.mjs [<name> …] [--out <folder>] [--built <folder>]\n'
    + `Pictures: ${PICTURES.map((picture) => picture.name).join(', ')}`);
  return 2;
}

async function main(args) {
  const names = [];
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--out' || arg === '--built') {
      index += 1;
      if (!args[index]) return usage(`${arg} needs a folder.`);
      options[arg.slice(2)] = resolve(args[index]);
    } else if (arg.startsWith('-')) return usage();
    else names.push(arg);
  }
  const unknown = names.find((name) => !PICTURES.some((picture) => picture.name === name));
  if (unknown) return usage(`No picture has the name "${unknown}".`);
  try {
    await makePictures(names.length ? PICTURES.filter((picture) => names.includes(picture.name)) : PICTURES, options);
    return 0;
  } catch (error) {
    console.error(error instanceof Stop ? error.message : error);
    return 1;
  }
}

process.exit(await main(process.argv.slice(2)));
