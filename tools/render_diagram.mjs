#!/usr/bin/env node
// Write the PNG of a diagram from its HTML source (spec #598). The style is in dev/diagram-style.md.
//
// Usage, from the root directory of the repository:
//   node tools/render_diagram.mjs <source.html> [out.png]
//
// Example:
//   node tools/render_diagram.mjs dev/architecture.html
//
// Without out.png, the PNG has the name of the source and is beside it. This line in the source
// names a different one, for example for a page of docs/:
//   <meta name="diagram-png" content="../docs/images/<name>.png">
//
// The PNG shows only the <svg>, with 2 pixels for each px of its canvas. The fonts Inter and
// Roboto Mono come from the dev dependencies of ui, not from the computer and not from the
// network. So each computer draws the same letters.
//
// The source cannot reach the network. Chromium does not run the JavaScript of the source, stops
// each request over HTTP, and finds no address of a computer.
//
// The script writes no PNG and fails:
//   - when Playwright, Chromium or the fonts are missing,
//   - when a text uses a different font. The message names the text and the font. This also finds a
//     character that Inter or Roboto Mono does not have,
//   - when the source has not exactly one <svg>, or the page shows it with a different size than its
//     width and height.
// Exit code 0: the PNG is written. 1: a problem in the source. 2: usage, or a missing part.
//
// The option --fonts <folder> gives a different folder for the font packages. The tests use it.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { SETUP, startChromium } from './chromium.mjs';

const UI = fileURLToPath(new URL('../ui/', import.meta.url));
const PIXELS = 2;
// The weights that a diagram can use (dev/diagram-style.md, "Typography").
const FONTS = [
  { family: 'Inter', folder: 'inter', weights: [400, 500, 600] },
  { family: 'Roboto Mono', folder: 'roboto-mono', weights: [400, 500] },
];
// tools/check_diagrams.py has the same expression.
const PNG_NAME = /^(?:\.\.\/docs\/images\/)?[A-Za-z0-9][A-Za-z0-9_-]*\.png$/;

function stop(code, message) {
  console.error(message);
  process.exit(code);
}

const args = process.argv.slice(2);
let fonts = join(UI, 'node_modules', '@fontsource');
const option = args.indexOf('--fonts');
if (option >= 0) [, fonts] = args.splice(option, 2);
const [sourceArg, outArg] = args;
if (!sourceArg || !fonts || args.length > 2) stop(2, 'Usage: node tools/render_diagram.mjs <source.html> [out.png]');
const source = resolve(sourceArg);
if (!existsSync(source)) stop(2, `${sourceArg} does not exist.`);

/** The @font-face rules of the packages, with each font file as a data: address. */
function fontFaces() {
  return FONTS.flatMap(({ family, folder, weights }) => weights.map((weight) => {
    const file = join(fonts, folder, `${weight}.css`);
    if (!existsSync(file)) stop(2, `${family} is not loaded: ${file} is missing. ${SETUP}`);
    return readFileSync(file, 'utf8').replace(/url\((\.\/files\/[^)]+\.woff2)\)/g, (_, name) => (
      `url(data:font/woff2;base64,${readFileSync(join(dirname(file), name)).toString('base64')})`));
  })).join('\n');
}
const css = fontFaces();

let browser;
try {
  // The rule also stops a connection that is no request, for example <link rel="preconnect">.
  browser = await startChromium({ args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
} catch (err) {
  stop(2, err.message);
}

async function render() {
  const page = await browser.newPage({ deviceScaleFactor: PIXELS, javaScriptEnabled: false });
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(pathToFileURL(source).href);

  const { count, width, height, png } = await page.evaluate(() => {
    const svg = document.querySelector('svg');
    return {
      count: document.querySelectorAll('svg').length,
      width: Number.parseInt(svg?.getAttribute('width'), 10),
      height: Number.parseInt(svg?.getAttribute('height'), 10),
      png: document.querySelector('meta[name="diagram-png"]')?.content,
    };
  });
  if (count !== 1) throw new Error(`The source needs exactly one <svg>. It has ${count}.`);
  if (!(width > 0 && height > 0)) throw new Error('The <svg> needs a width and a height in px.');
  if (png !== undefined && !PNG_NAME.test(png)) {
    throw new Error('The line diagram-png must name "<name>.png" or "../docs/images/<name>.png".');
  }
  const out = resolve(outArg ?? (png ? join(dirname(source), png) : source.replace(/\.html?$/i, '') + '.png'));

  await page.setViewportSize({ width: width + 100, height: height + 100 });
  // The picture starts at a full pixel, also when the page has a margin or text above it.
  // Not page.addStyleTag: without the JavaScript of the page, it waits without an end.
  await page.evaluate((content) => {
    const style = document.createElement('style');
    style.textContent = content;
    document.head.append(style);
  }, `${css}\nsvg{position:absolute;z-index:9999;left:0;top:0;margin:0}`);
  await page.evaluate(async (families) => {
    await Promise.all(families.flatMap(({ family, weights }) => (
      weights.map((weight) => document.fonts.load(`${weight} 16px "${family}"`)))));
    // A character outside the Latin letters is in a font file of its own. The layout starts its load.
    document.querySelector('svg').getBoundingClientRect();
    await document.fonts.ready;
  }, FONTS);

  // Ask Chromium for the font of each drawn letter. The name in the source does not tell it.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send('DOM.enable');
  await devtools.send('CSS.enable');
  const { root } = await devtools.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await devtools.send(
    'DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'svg text, svg foreignObject' });
  const texts = await page.locator('svg text, svg foreignObject').allTextContents();
  const wrong = [];
  for (const [index, nodeId] of nodeIds.entries()) {
    const used = (await devtools.send('CSS.getPlatformFontsForNode', { nodeId })).fonts;
    const other = used.filter((font) => !font.isCustomFont
      || !FONTS.some(({ family }) => font.familyName.startsWith(family)));
    if (other.length) wrong.push(`  "${texts[index].trim()}" uses ${other.map((f) => f.familyName).join(', ')}`);
  }
  if (wrong.length) {
    throw new Error(`These texts do not use Inter or Roboto Mono:\n${wrong.join('\n')}\n`
      + 'Correct the font-family, or replace the character that the font does not have.');
  }

  const box = await page.locator('svg').boundingBox();
  if (box.width !== width || box.height !== height) {
    throw new Error(`The page shows the <svg> with ${box.width} × ${box.height} px, not with its size `
      + `${width} × ${height}. Remove the CSS that changes its size.`);
  }
  const image = await page.screenshot({ fullPage: true, clip: box, animations: 'disabled' });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, image);
  console.log(`${out}: ${width * PIXELS} × ${height * PIXELS} pixels for a canvas of ${width} × ${height} px`);
}

let problem;
try {
  await render();
} catch (err) {
  problem = err.message;
}
await browser.close();
if (problem) stop(1, problem);
