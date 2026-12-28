// Check that the shipped page is the build of its sources (ticket #432, spec #425).
//
// plugin/ui/scripts/page-hash.mjs --check compares only the hash of the sources with
// plugin/mcp/beancount_mcp/webui/sources.sha256. This script also builds the page from the
// sources into a temporary folder and compares each file with webui/. So a changed file in
// webui/ with an unchanged hash fails.
//
// The page holds each script as a gzip file: assets/<name>.js.gz (plugin/ui/scripts/pageGzip.mjs,
// ticket #494). The script compares the bytes of the gzip files, not the unpacked scripts: the
// same sources give the same gzip file. When only the gzip bytes differ, the line of the file
// says so.
//
// Usage, from any directory:
//   node tools/check_page_build.mjs
//       build the page into a temporary folder (vite build --mode page) and compare it with webui/
//   node tools/check_page_build.mjs --compare <shipped folder> <built folder>
//       compare two folders only, without a build (for the tests)
//
// The build uses plugin/ui/node_modules: tools/check.sh runs npm ci before it when node_modules
// does not match package-lock.json. The script writes nothing into webui/. It leaves out
// sources.sha256: page-hash.mjs writes it, not the build, and page-hash.mjs --check checks it.
//
// Exit code 0: the folders have the same files with the same bytes. 1: a difference or a failed
// build. 2: usage error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const UI = join(ROOT, 'plugin', 'ui');
const PAGE = join(ROOT, 'plugin', 'mcp', 'beancount_mcp', 'webui');
const VITE = join(UI, 'node_modules', 'vite', 'bin', 'vite.js');
const NOT_BUILT = new Set(['sources.sha256']);
const BUILD_COMMAND = 'npm --prefix plugin/ui ci, then npm --prefix plugin/ui run build:page';

/** The files under a folder, as paths with "/", sorted. */
function files(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((path) => !NOT_BUILT.has(path))
    .sort();
}

/** The paths that differ: missing in one folder, or with other bytes. */
function differences(shipped, built) {
  const inShipped = new Set(files(shipped));
  const inBuilt = new Set(files(built));
  const result = [];
  for (const path of [...new Set([...inShipped, ...inBuilt])].sort()) {
    if (!inBuilt.has(path)) result.push(`${path} (not in the fresh build)`);
    else if (!inShipped.has(path)) result.push(`${path} (missing in webui/)`);
    else {
      const [inWebui, fresh] = [readFileSync(join(shipped, path)), readFileSync(join(built, path))];
      if (inWebui.equals(fresh)) continue;
      result.push(path.endsWith('.gz') && sameUnpacked(inWebui, fresh)
        ? `${path} (other bytes, the same content after unpacking: `
          + 'the gzip of another computer or another version of Node.js)'
        : `${path} (other bytes)`);
    }
  }
  return result;
}

/** True when two gzip files hold the same bytes. False when one is not a gzip file. */
function sameUnpacked(one, other) {
  try {
    return gunzipSync(one).equals(gunzipSync(other));
  } catch {
    return false;
  }
}

function compare(shipped, built) {
  const found = differences(shipped, built);
  if (found.length === 0) {
    console.log('The shipped page is the build of its sources.');
    return 0;
  }
  console.error('The shipped page (plugin/mcp/beancount_mcp/webui/) is not the build of its sources.');
  console.error('These files differ from a fresh build:');
  for (const line of found) console.error(`  ${line}`);
  console.error(`Build the page again and commit the result: ${BUILD_COMMAND}`);
  return 1;
}

function buildAndCompare() {
  if (!existsSync(VITE)) {
    console.error(`Vite is not installed in plugin/ui/node_modules. Run: npm --prefix plugin/ui ci`);
    return 1;
  }
  const out = mkdtempSync(join(tmpdir(), 'page-build-'));
  try {
    console.log(`Build of the page into ${out}`);
    // The working directory is plugin/ui: vite.config.ts names its inputs relative to it.
    const build = spawnSync(
      process.execPath,
      [VITE, 'build', '--mode', 'page', '--outDir', out, '--emptyOutDir', '--logLevel', 'warn'],
      { cwd: UI, stdio: 'inherit' });
    if (build.status !== 0) {
      console.error('The build of the page failed. The output of Vite is above.');
      return 1;
    }
    return compare(PAGE, out);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const args = process.argv.slice(2);
if (args.length === 0) {
  process.exit(buildAndCompare());
} else if (args[0] === '--compare' && args.length === 3) {
  process.exit(compare(resolve(args[1]), resolve(args[2])));
} else {
  console.error('Usage: node tools/check_page_build.mjs [--compare <shipped folder> <built folder>]');
  process.exit(2);
}
