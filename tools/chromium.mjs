// Start the Chromium of the Playwright of ui, with one error message for a missing part.
// tools/app_pictures.mjs, tools/check_page_run.mjs, tools/render_diagram.mjs and tools/ui_look.mjs
// import this file. Playwright is a dev dependency of ui, so the script takes it from ui/node_modules.
import { createRequire } from 'node:module';

export const SETUP = 'Run "npm ci" and then "npx playwright install chromium" in ui '
  + '(dev/README.md, section "Tests").';

/**
 * Start Chromium. Gives the browser of Playwright.
 * `options`: the options of `chromium.launch`. The message of an error tells the repair.
 */
export async function startChromium(options = {}) {
  let chromium;
  try {
    ({ chromium } = createRequire(new URL('../ui/package.json', import.meta.url))('playwright'));
  } catch {
    throw new Error(`Playwright is not installed in ui/node_modules. ${SETUP}`);
  }
  try {
    return await chromium.launch(options);
  } catch (error) {
    throw new Error(`Chromium of Playwright does not start: ${error.message.split('\n')[0]}. ${SETUP}`);
  }
}
