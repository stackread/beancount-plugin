// A Vite plugin for the shipped page (`npm run build:page`). It leaves three parts out of the page
// that no page uses (spec #455, Q5.1 to Q5.3, tickets #491 and #492).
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
// 3. The icons of EUI outside the list of the page. The icon map of EUI (`icon_map.js`) has 571
//    names for 534 icon files. It has one `import()` for each name, so the build holds each file:
//    795 kB. The page shows only the icons of the list `src/app/bundledIcons.ts`. The list imports
//    their files and registers them. So the plugin replaces each `import()` of the icon map. An
//    icon outside the list then writes a message with `console.error` and shows the empty icon.
//
// The plugin stops the build when the bundle still has a module of one of the three parts, when
// the core of `refractor` does not have the expected lines, or when the icon map has no `import()`
// in the expected lines.
//
// `npm run dev`, `npm run build` and the tests do not use the plugin: they keep the full packages.
//
// The file is JavaScript: plugin/ui has no types of Node.js. pageCuts.d.mts gives the type.
import { fileURLToPath } from 'node:url';

const MOMENT_UTC = fileURLToPath(new URL('../src/page/momentTimezoneUtc.ts', import.meta.url));

const REFRACTOR_CORE = /[\\/]node_modules[\\/]refractor[\\/]core\.js$/;
const CORE_REQUIRE = /^var (\w+) = require\('\.\/lang\/[\w-]+'\)\n/gm;
const CORE_LANGUAGES = 4;

const ICON_MAP = /[\\/]node_modules[\\/]@elastic[\\/]eui[\\/]es[\\/]components[\\/]icon[\\/]icon_map\.js$/;
/** One entry of the icon map: `<name>: function () { return import('./assets/<file>');`. */
const ICON_LOADER = /^(  (\w+): (?:withMetadata\()?function ?\w*\(\) \{\n    return )import\('\.\/assets\/[\w.-]+'\);/gm;
const ICON_IMPORT = /import\('\.\/assets\//g;
/** The file of an icon of EUI. Group 1 is its name without ".js". */
const ICON_FILE = /[\\/]node_modules[\\/]@elastic[\\/]eui[\\/]es[\\/]components[\\/]icon[\\/]assets[\\/]([\w.-]+?)(?:\.js)?$/;
/** The module with the list of the icons of the page. */
const ICON_LIST = /[\\/]src[\\/]app[\\/]bundledIcons\.ts$/;
const ICON_LIST_PATH = 'plugin/ui/src/app/bundledIcons.ts';
/** The code that the icon map gets in place of its `import()` calls. */
const NOT_BUNDLED = `import { icon as iconNotBundled } from './assets/empty';
var iconsNotBundled = {};
function notBundledIcon(name) {
  // One message for each icon: some components can ask for the icon before the first answer.
  if (!iconsNotBundled[name]) {
    iconsNotBundled[name] = true;
    console.error('The page does not hold the icon "' + name + '". Add it to the list ${ICON_LIST_PATH}.');
  }
  return Promise.resolve({ icon: iconNotBundled });
}
`;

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

/**
 * The icon map of EUI without an `import()` of an icon file. The loader of each icon writes a
 * message with `console.error` and gives the empty icon. An icon of the list never calls its
 * loader: `appendIconComponentCache` registers it before the first render.
 * Throws when the code has an `import()` that is not in the expected lines.
 */
export function iconMapWithoutLoaders(code) {
  const imports = (code.match(ICON_IMPORT) ?? []).length;
  let replaced = 0;
  const result = code.replace(ICON_LOADER, (_match, start, name) => {
    replaced += 1;
    return `${start}notBundledIcon('${name}');`;
  });
  if (imports === 0 || replaced !== imports) {
    throw new Error(
      `@elastic/eui/es/components/icon/icon_map.js has ${imports} import() of an icon file, and `
      + `${replaced} of them are in the expected lines. Read the new icon_map.js and change `
      + 'plugin/ui/scripts/pageCuts.mjs.');
  }
  return NOT_BUNDLED + result;
}

/**
 * The names of the icon files of EUI in the bundle, sorted. Throws when the bundle holds an icon
 * file that the list of the page does not import, or when it does not hold the list.
 * `importsOf(id)` gives the ids of the modules that the module `id` imports.
 */
export function bundledIconFiles(moduleIds, importsOf) {
  const ids = moduleIds.map((id) => id.replace(/^\0/, ''));
  const list = ids.find((id) => ICON_LIST.test(id));
  if (!list) {
    throw new Error(`The page does not hold the list of its icons, ${ICON_LIST_PATH}. Import it in src/main.tsx.`);
  }
  const listed = new Set(importsOf(list).filter((id) => ICON_FILE.test(id)));
  const inBundle = ids.filter((id) => ICON_FILE.test(id));
  const extra = inBundle.filter((id) => !listed.has(id));
  if (extra.length > 0) {
    throw new Error(
      `The page holds ${extra.length} icon file(s) of EUI outside the list of its icons: ${extra.join(', ')}. `
      + `Add each icon to ${ICON_LIST_PATH}, or remove its import (plugin/ui/README.md, section "The icons of the page").`);
  }
  return inBundle.map((id) => ICON_FILE.exec(id)[1]).sort();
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
      const change = REFRACTOR_CORE.test(id) ? coreWithoutLanguages : ICON_MAP.test(id) ? iconMapWithoutLoaders : null;
      if (!change) return null;
      try {
        return { code: change(code), map: null };
      } catch (error) {
        return this.error(error.message);
      }
    },
    generateBundle(_options, bundle) {
      const moduleIds = Object.values(bundle).flatMap((chunk) => (chunk.type === 'chunk' ? Object.keys(chunk.modules) : []));
      for (const id of moduleIds) {
        const found = LEFT_OUT.find((entry) => entry.module.test(id.replace(/^\0/, '')));
        if (found) {
          this.error(
            `The page holds ${found.part}: ${id}. The page build leaves this part out `
            + '(plugin/ui/README.md, section "The shipped page").');
        }
      }
      // A bundle without a module is not the page.
      if (moduleIds.length === 0) return;
      try {
        const icons = bundledIconFiles(moduleIds, (id) => this.getModuleInfo(id)?.importedIds ?? []);
        this.info(`The page holds ${icons.length} icon files of EUI (${ICON_LIST_PATH}).`);
      } catch (error) {
        this.error(error.message);
      }
    },
  };
}
