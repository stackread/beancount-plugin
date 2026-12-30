// Check the two size limits of the installed plugin (ticket #496, spec #455, Q12 and Q13).
//
// The marketplace copies the folder plugin/ to the computer of the end user. Two limits keep it
// small. tools/check.sh checks them for each change: with a check only at the release, the
// developer sees a growth weeks after its cause.
//   1. The built page "Haushaltsbuch" (plugin/mcp/beancount_mcp/webui/): all its files together.
//      The check measures a fresh build of the page, not webui/: only the release commits webui/.
//   2. The files of plugin/ that git tracks, without webui/.
// The limits are the constants LIMITS below. No other script holds them. The documents that
// name the numbers are in dev/README.md, section "Size limits".
//
// Usage, from any directory:
//   node tools/check_size.mjs --build-page <folder>
//       build the page into <folder> (vite build --mode page, tools/page_build.mjs) and check
//       limit 1. The folder stays: tools/check.sh gives it to the steps of --page and --page-run.
//       The build writes the bytes of each package of the bundle into <folder>.packages.json.
//   node tools/check_size.mjs --page <folder> [--packages <JSON file>]
//       check limit 1 for a built page that exists, without a build
//   node tools/check_size.mjs --plugin [--root <repository>]
//       check limit 2 for the repository of this script, or for <repository>
//   Each mode takes --summary <file>: the script writes one line with the size and the limit
//   into the file. tools/check.sh prints the line in its summary.
//
// Limit 1 counts each file of the folder. The build does not write sources.sha256:
// ui/scripts/page-hash.mjs writes it after the build, with 65 bytes. When the folder does not
// have the file, the check adds these 65 bytes, so the size is the size of webui/ after a release.
//
// Limit 2 counts the files of `git ls-files plugin` with their size in the working tree. So a
// file counts after `git add`, before a commit.
//
// On a failure, the message tells the size, the limit and the 5 largest files. For limit 1 with
// a packages file, it also tells the 5 largest packages of the bundle.
//
// The script writes nothing into plugin/mcp/beancount_mcp/webui/.
//
// Exit code 0: the size is at most the limit. 1: the size is above the limit, or the build or
// git failed. 2: usage error.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import { buildPage, ROOT } from './page_build.mjs';

/**
 * The two limits, in bytes. 1 MB is 1,000,000 bytes (spec #455, Q12).
 *
 * On 2026-12-28 the limits left about 0.1 MB for the page and 0.55 MB for the plugin. The
 * aim: a new dependency of the page fails the check, and the plugin has room for tools and skills.
 *
 * Only a spec raises a limit. The spec writes the reason into its decisions, and its ticket
 * changes the number here. Do not raise a limit to make a check pass.
 */
const LIMITS = {
  /** Limit 1: the built page, plugin/mcp/beancount_mcp/webui/. */
  page: 1_000_000,
  /** Limit 2: the tracked files of plugin/ without the built page. */
  plugin: 1_500_000,
};

const PLUGIN = 'plugin';
const WEBUI = 'plugin/mcp/beancount_mcp/webui/';
const HASH_FILE = 'sources.sha256';
/** The bytes of sources.sha256: 64 hex digits and a line feed (ui/scripts/page-hash.mjs). */
const HASH_FILE_BYTES = 65;
const LARGEST = 5;
const RAISE = 'Only a spec raises a limit, with the reason in its decisions '
  + '(LIMITS in tools/check_size.mjs, dev/README.md, section "Size limits").';

const number = (bytes) => bytes.toLocaleString('en-US');
const percent = (bytes, limit) => `${Math.floor((bytes / limit) * 100)} %`;

/** The `count` largest entries of [{ name, bytes }], as lines. The name breaks a tie. */
function largest(entries, count = LARGEST) {
  const sorted = [...entries].sort((a, b) => b.bytes - a.bytes || (a.name < b.name ? -1 : 1));
  const width = Math.max(...sorted.slice(0, count).map((entry) => number(entry.bytes).length));
  return sorted.slice(0, count).map((entry) => `  ${number(entry.bytes).padStart(width)}  ${entry.name}`);
}

/**
 * Compare the size with the limit and print the result. Gives the exit code.
 * `what`: the name of the measured thing. `extra`: more lines for a failure.
 */
function report({ what, files, limit, summary, extra = [] }) {
  const bytes = files.reduce((sum, file) => sum + file.bytes, 0);
  const line = `${what}: ${number(bytes)} of ${number(limit)} bytes (${percent(bytes, limit)}), ${files.length} files`;
  if (summary) writeFileSync(summary, `${line}\n`);
  if (bytes <= limit) {
    console.log(line);
    return 0;
  }
  console.error(`${what} has ${number(bytes)} bytes. The limit is ${number(limit)} bytes (spec #455, Q12).`);
  console.error(`It is ${number(bytes - limit)} bytes above the limit.`);
  console.error(`The ${Math.min(LARGEST, files.length)} largest files:`);
  for (const text of largest(files)) console.error(text);
  for (const text of extra) console.error(text);
  console.error(RAISE);
  return 1;
}

/** The files under a folder, as [{ name, bytes }] with "/" in the name. */
function filesOf(folder) {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return { name: relative(folder, path).split(sep).join('/'), bytes: lstatSync(path).size };
    });
}

/** The lines with the largest packages of the bundle, or no line without a packages file. */
function packageLines(packagesFile) {
  if (!packagesFile || !existsSync(packagesFile)) return [];
  let packages;
  try {
    packages = Object.entries(JSON.parse(readFileSync(packagesFile, 'utf8')))
      .map(([name, bytes]) => ({ name, bytes }));
  } catch {
    return [];
  }
  if (packages.length === 0) return [];
  return [
    `The ${Math.min(LARGEST, packages.length)} largest packages of the bundle `
      + '(bytes of the code before the minifier and gzip):',
    ...largest(packages),
  ];
}

/** Limit 1 for the built page in `folder`. */
function checkPage(folder, { packagesFile, summary }) {
  if (!existsSync(join(folder, 'index.html'))) {
    console.error(`${folder} has no index.html. Give the folder of a built page.`);
    return 1;
  }
  const files = filesOf(folder);
  if (!files.some((file) => file.name === HASH_FILE)) {
    files.push({ name: `${HASH_FILE} (not in the build: page-hash.mjs writes it)`, bytes: HASH_FILE_BYTES });
  }
  return report({
    what: 'The built page',
    files,
    limit: LIMITS.page,
    summary,
    extra: packageLines(packagesFile),
  });
}

/** Build the page into `folder`, then limit 1. */
function buildAndCheckPage(folder, { summary }) {
  const packagesFile = `${folder}.packages.json`;
  if (!buildPage(folder, { packagesFile })) return 1;
  return checkPage(folder, { packagesFile, summary });
}

/** Limit 2 for the repository in `root`. */
function checkPlugin(root, { summary }) {
  // -z: git does not quote a path with a special character.
  const listed = spawnSync('git', ['-C', root, 'ls-files', '-z', '--', PLUGIN], { encoding: 'utf8' });
  if (listed.error || listed.status !== 0) {
    console.error(`git does not list the tracked files of ${join(root, PLUGIN)}: `
      + `${(listed.error?.message ?? listed.stderr).trim()}`);
    return 1;
  }
  const files = listed.stdout.split('\0')
    .filter((name) => name !== '' && !name.startsWith(WEBUI))
    // A tracked file that the working tree does not have counts 0 bytes.
    .map((name) => ({ name, bytes: lstatSync(join(root, name), { throwIfNoEntry: false })?.size ?? 0 }));
  if (files.length === 0) {
    console.error(`git tracks no file in ${join(root, PLUGIN)}. Give the root of the repository.`);
    return 1;
  }
  return report({
    what: 'The folder plugin/ without the built page',
    files,
    limit: LIMITS.plugin,
    summary,
  });
}

function usage() {
  console.error('Usage: node tools/check_size.mjs --build-page <folder> [--summary <file>]');
  console.error('       node tools/check_size.mjs --page <folder> [--packages <JSON file>] [--summary <file>]');
  console.error('       node tools/check_size.mjs --plugin [--root <repository>] [--summary <file>]');
  return 2;
}

function main(args) {
  const [mode, ...rest] = args;
  const options = {};
  let folder;
  if (mode === '--build-page' || mode === '--page') {
    folder = rest.shift();
    if (!folder || folder.startsWith('-')) return usage();
  }
  const allowed = { '--build-page': ['--summary'], '--page': ['--packages', '--summary'], '--plugin': ['--root', '--summary'] }[mode];
  if (!allowed) return usage();
  while (rest.length > 0) {
    const flag = rest.shift();
    const value = rest.shift();
    if (!allowed.includes(flag) || value === undefined) return usage();
    options[flag.slice(2)] = resolve(value);
  }
  if (mode === '--build-page') return buildAndCheckPage(resolve(folder), options);
  if (mode === '--page') return checkPage(resolve(folder), { packagesFile: options.packages, summary: options.summary });
  return checkPlugin(options.root ?? ROOT, options);
}

process.exit(main(process.argv.slice(2)));
