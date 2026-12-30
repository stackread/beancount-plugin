// Build the page "Haushaltsbuch" into a folder outside the repository (ticket #496, spec #455).
//
// Three checks need a fresh build of the page: tools/check_size.mjs, tools/check_page_build.mjs
// and tools/check_page_run.mjs. The pictures of the docs need it too: tools/app_pictures.mjs. Each
// of them imports `buildPage` from this file. tools/check.sh
// builds the page one time, for the size of the page, and gives the folder to the other two.
//
// The build is `vite build --mode page`, as `npm run build:page` in ui, but with another output
// folder. It writes nothing into plugin/mcp/beancount_mcp/webui/. It does not write
// sources.sha256: ui/scripts/page-hash.mjs writes that file, not the build.
//
// The build uses ui/node_modules: tools/check.sh runs npm ci before it when node_modules does
// not match package-lock.json.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const UI = join(ROOT, 'ui');
const VITE = join(UI, 'node_modules', 'vite', 'bin', 'vite.js');

/**
 * Build the page into `out`. True when the build passed.
 * `packagesFile`: the build also writes the bytes of each package of the bundle into this JSON
 * file (ui/scripts/pagePackages.mjs).
 */
export function buildPage(out, { packagesFile } = {}) {
  if (!existsSync(VITE)) {
    console.error('Vite is not installed in ui/node_modules. Run: npm --prefix ui ci');
    return false;
  }
  console.log(`Build of the page into ${out}`);
  const env = { ...process.env };
  if (packagesFile) env.PAGE_PACKAGES_FILE = packagesFile;
  else delete env.PAGE_PACKAGES_FILE;
  // The working directory is ui: vite.config.ts names its inputs relative to it.
  const build = spawnSync(
    process.execPath,
    [VITE, 'build', '--mode', 'page', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'],
    { cwd: UI, stdio: 'inherit', env });
  if (build.status !== 0) console.error('The build of the page failed. The output of Vite is above.');
  return build.status === 0;
}
