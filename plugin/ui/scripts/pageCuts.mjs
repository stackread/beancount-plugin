// A Vite plugin for the shipped page (`npm run build:page`): it leaves two parts out of the page
// that no page uses (spec #455, Q5.1 and Q5.2, ticket #491).
//
// 1. The languages of the syntax highlighter. EUI imports `refractor`, and its index registers
//    each language: 588 kB. The app shows only inline `EuiCode` without a language. So the import
//    `refractor` gets `refractor/core.js`, and the plugin removes the four languages that the
//    core registers itself (markup, css, clike, javascript). The core keeps the language `text`,
//    the default of `EuiCode`.
// 2. The data of all time zones. `@elastic/charts` imports `moment-timezone`, and its index loads
//    `data/packed/latest.json`: 725 kB. Each chart over time sets the zone UTC. So the import
//    `moment-timezone` gets `src/page/momentTimezoneUtc.ts`: the code without data, with the zone
//    UTC only.
//
// The plugin stops the build when the bundle still has a module of one of the two parts, or when
// the core of `refractor` does not have the expected lines.
//
// `npm run dev`, `npm run build` and the tests do not use the plugin: they keep the full packages.
//
// The file is JavaScript: plugin/ui has no types of Node.js. pageCuts.d.mts gives the type.
import { fileURLToPath } from 'node:url';

const MOMENT_UTC = fileURLToPath(new URL('../src/page/momentTimezoneUtc.ts', import.meta.url));

const REFRACTOR_CORE = /[\\/]node_modules[\\/]refractor[\\/]core\.js$/;
const CORE_REQUIRE = /^var (\w+) = require\('\.\/lang\/[\w-]+'\)\n/gm;
const CORE_LANGUAGES = 4;

/** The modules that the page must not hold, each with the part that it belongs to. */
const LEFT_OUT = [
  { module: /[\\/]node_modules[\\/]refractor[\\/](lang[\\/]|index\.js)/, part: 'a language of refractor' },
  {
    module: /[\\/]node_modules[\\/]moment-timezone[\\/](data[\\/]|builds[\\/]|index\.js)/,
    part: 'the data of the time zones of moment-timezone',
  },
];

/**
 * The core of `refractor` without the languages that it registers itself: without each line
 * `var <name> = require('./lang/<file>')` and each line `register(<name>)`.
 * Throws when the code does not have these lines for `CORE_LANGUAGES` languages.
 */
export function coreWithoutLanguages(code) {
  const names = [...code.matchAll(CORE_REQUIRE)].map((match) => match[1]);
  let result = code.replace(CORE_REQUIRE, '');
  let registered = 0;
  for (const name of names) {
    const line = `register(${name})\n`;
    if (result.includes(line)) registered += 1;
    result = result.replace(line, '');
  }
  if (names.length !== CORE_LANGUAGES || registered !== CORE_LANGUAGES || result.includes('./lang/')) {
    throw new Error(
      `refractor/core.js does not load and register ${CORE_LANGUAGES} languages in the expected lines. `
      + 'Read the new core.js and change plugin/ui/scripts/pageCuts.mjs.');
  }
  return result;
}

/** @returns {import('vite').Plugin} */
export function pageCuts() {
  return {
    name: 'page-cuts',
    // Before the plugins of Vite: they then resolve and transform the result.
    enforce: 'pre',
    async resolveId(source, importer, options) {
      if (source === 'refractor') {
        return this.resolve('refractor/core.js', importer, { ...options, skipSelf: true });
      }
      if (source === 'moment-timezone') return MOMENT_UTC;
      return null;
    },
    transform(code, id) {
      // Only the file itself: an id with a query is a proxy module of the CommonJS plugin.
      if (!REFRACTOR_CORE.test(id)) return null;
      try {
        return { code: coreWithoutLanguages(code), map: null };
      } catch (error) {
        return this.error(error.message);
      }
    },
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          const found = LEFT_OUT.find((entry) => entry.module.test(id.replace(/^\0/, '')));
          if (found) {
            this.error(
              `The page holds ${found.part}: ${id}. The page build leaves this part out `
              + '(plugin/ui/README.md, section "The shipped page").');
          }
        }
      }
    },
  };
}
