// The plugin of the page build (scripts/pageCuts.mjs). `tools/check.sh --page-run` opens the pages
// of a build with the plugin in Chromium.
import core from 'refractor/core.js?raw';
import iconMap from '../../node_modules/@elastic/eui/es/components/icon/icon_map.js?raw';
import { BUNDLED_ICONS } from '../app/bundledIcons';
import listSource from '../app/bundledIcons.ts?raw';
import { bundledIconFiles, coreWithoutLanguages, iconMapWithoutLoaders, pageCuts } from '../../scripts/pageCuts.mjs';

/** The hooks of the plugin that the tests call. */
interface Hooks {
  resolveId(this: unknown, source: string, importer?: string, options?: object): Promise<unknown>;
  transform(this: unknown, code: string, id: string): { code: string } | null;
  generateBundle(this: unknown, options: object, bundle: object): void;
}

const hooks = pageCuts() as unknown as Hooks;

/** A plugin context: `error()` throws, as in Rollup. */
const context = {
  error(message: string): never {
    throw new Error(message);
  },
  resolve: (source: string) => Promise.resolve({ id: `/node_modules/${source}` }),
  // The list of the icons imports the icon `warning`.
  getModuleInfo: (id: string) => ({ importedIds: id === LIST ? [icon('warning')] : [] }),
  info: () => undefined,
};

const LIST = '/x/src/app/bundledIcons.ts';
/** The id of an icon file of EUI. */
const icon = (file: string) => `/x/node_modules/@elastic/eui/es/components/icon/assets/${file}.js`;

describe('coreWithoutLanguages', () => {
  it('removes each language from the core of the installed refractor', () => {
    expect(core).toContain("require('./lang/javascript')");
    const result = coreWithoutLanguages(core);
    expect(result).not.toContain('./lang/');
    expect(result).not.toMatch(/^register\(/m);
    // The rest of the core stays.
    expect(result).toContain("require('prismjs/components/prism-core')");
    expect(result).toContain('refract.highlight = highlight');
    expect(core.split('\n').length - result.split('\n').length).toBe(8);
  });

  it('throws for a core with different lines', () => {
    expect(() => coreWithoutLanguages("var markup = require('./lang/markup')\nregister(markup)\n")).toThrow(
      /refractor\/core\.js does not load and register 4 languages/,
    );
    expect(() => coreWithoutLanguages(core.replace("var js = require('./lang/javascript')", "import js from './lang/javascript'"))).toThrow(
      /Read the new core\.js/,
    );
  });
});

describe('pageCuts', () => {
  it('gives the import of refractor its core and the import of moment-timezone the UTC module', async () => {
    expect(await hooks.resolveId.call(context, 'refractor', '/a.js', {})).toEqual({ id: '/node_modules/refractor/core.js' });
    expect(await hooks.resolveId.call(context, 'moment-timezone', '/a.js', {})).toMatch(/src[\\/]page[\\/]momentTimezoneUtc\.ts$/);
    expect(await hooks.resolveId.call(context, 'moment-timezone/moment-timezone.js', '/a.js', {})).toBeNull();
    expect(await hooks.resolveId.call(context, 'moment', '/a.js', {})).toBeNull();
  });

  it('changes only the core of refractor', () => {
    expect(hooks.transform.call(context, core, '/x/node_modules/refractor/core.js')?.code).toBe(coreWithoutLanguages(core));
    expect(hooks.transform.call(context, core, '/x/node_modules/refractor/core.js?commonjs-es-import')).toBeNull();
    expect(hooks.transform.call(context, core, '/x/node_modules/prismjs/components/prism-core.js')).toBeNull();
    expect(() => hooks.transform.call(context, 'module.exports = {}\n', '/x/node_modules/refractor/core.js')).toThrow(/expected lines/);
  });

  it('stops the build when the bundle holds a part that the page leaves out', () => {
    const bundle = (id: string) => ({ 'assets/index.js': { type: 'chunk', modules: { '/x/src/main.tsx': {}, [LIST]: {}, [id]: {} } } });
    expect(() => hooks.generateBundle.call(context, {}, bundle('/x/node_modules/refractor/lang/python.js'))).toThrow(
      /The page holds a language of refractor: .*python\.js/,
    );
    expect(() => hooks.generateBundle.call(context, {}, bundle('/x/node_modules/refractor/index.js'))).toThrow(/a language of refractor/);
    expect(() => hooks.generateBundle.call(context, {}, bundle('\0/x/node_modules/moment-timezone/data/packed/latest.json'))).toThrow(
      /the data of the time zones of moment-timezone/,
    );
    expect(() => hooks.generateBundle.call(context, {}, bundle('/x/node_modules/moment-timezone/index.js'))).toThrow(/moment-timezone/);
    // The parts that the page keeps.
    for (const id of ['/x/node_modules/refractor/core.js', '/x/node_modules/moment-timezone/moment-timezone.js', '/x/src/page/momentTimezoneUtc.ts']) {
      expect(() => hooks.generateBundle.call(context, {}, bundle(id))).not.toThrow();
    }
    expect(() => hooks.generateBundle.call(context, {}, { 'LICENSES.txt': { type: 'asset' } })).not.toThrow();
  });

  it('stops the build when the bundle holds an icon file outside the list, or not the list', () => {
    const bundle = (...ids: string[]) => ({ 'assets/index.js': { type: 'chunk', modules: Object.fromEntries(ids.map((id) => [id, {}])) } });
    expect(() => hooks.generateBundle.call(context, {}, bundle(LIST, icon('warning')))).not.toThrow();
    expect(() => hooks.generateBundle.call(context, {}, bundle(LIST, icon('warning'), icon('rocket')))).toThrow(
      /The page holds 1 icon file\(s\) of EUI outside the list of its icons: .*rocket\.js\. Add each icon to plugin\/ui\/src\/app\/bundledIcons\.ts/,
    );
    expect(() => hooks.generateBundle.call(context, {}, bundle('/x/src/main.tsx', icon('warning')))).toThrow(
      /The page does not hold the list of its icons, plugin\/ui\/src\/app\/bundledIcons\.ts/,
    );
  });

  it('changes the icon map of EUI', () => {
    const id = '/x/node_modules/@elastic/eui/es/components/icon/icon_map.js';
    expect(hooks.transform.call(context, iconMap, id)?.code).toBe(iconMapWithoutLoaders(iconMap));
    expect(hooks.transform.call(context, iconMap, '/x/node_modules/@elastic/eui/es/components/icon/icon.js')).toBeNull();
    expect(() => hooks.transform.call(context, 'export var typeToPathMap = {};\n', id)).toThrow(/expected lines/);
  });
});

describe('iconMapWithoutLoaders', () => {
  it('removes each import() of an icon file from the icon map of the installed EUI', () => {
    expect(iconMap).toContain("import('./assets/warning')");
    const result = iconMapWithoutLoaders(iconMap);
    expect(result).not.toMatch(/import\(/);
    // Each icon keeps its entry: EUI reads the names of the icons from the map.
    expect(result).toContain("return notBundledIcon('warning');");
    expect(result).toContain("return notBundledIcon('addToChat');");
    expect(result.match(/return notBundledIcon\(/g)).toHaveLength(iconMap.match(/import\('\.\/assets\//g)?.length ?? 0);
    // The loader of an icon outside the list gives the empty icon and names the list.
    expect(result).toContain("import { icon as iconNotBundled } from './assets/empty';");
    expect(result).toContain('Add it to the list plugin/ui/src/app/bundledIcons.ts.');
    expect(result).toContain('export var typeToPathMap = {');
  });

  it('throws for an icon map with an import() in a different line', () => {
    expect(() => iconMapWithoutLoaders(iconMap.replace("return import('./assets/warning');", "return load(import('./assets/warning'));"))).toThrow(
      /icon_map\.js has \d+ import\(\) of an icon file, and \d+ of them are in the expected lines\. Read the new icon_map\.js/,
    );
    expect(() => iconMapWithoutLoaders('export var typeToPathMap = {};\n')).toThrow(/has 0 import\(\)/);
  });
});

describe('bundledIconFiles', () => {
  const imports = (id: string) => (id === LIST ? [icon('warning'), icon('sort_up'), '/x/node_modules/@elastic/eui/es/components/icon/icon.js'] : []);

  it('gives the icon files of the bundle', () => {
    const ids = ['/x/src/main.tsx', LIST, `\0${icon('warning')}`, icon('sort_up'), '/x/node_modules/@elastic/eui/es/components/icon/icon.js'];
    expect(bundledIconFiles(ids, imports)).toEqual(['sort_up', 'warning']);
    expect(bundledIconFiles([LIST.replace(/\//g, '\\'), icon('warning')], () => [icon('warning')])).toEqual(['warning']);
  });

  it('throws for an icon file that the list does not import', () => {
    expect(() => bundledIconFiles([LIST, icon('warning'), icon('error_fill'), icon('rocket')], imports)).toThrow(/2 icon file\(s\).*error_fill\.js, .*rocket\.js/);
    expect(() => bundledIconFiles([icon('warning')], imports)).toThrow(/does not hold the list of its icons/);
  });

  it('counts one import of the list for each icon of the list', () => {
    // The page build holds the icon files that the list imports: their count is the length of the list.
    const files = [...listSource.matchAll(/^import \{ icon as \w+ \} from '@elastic\/eui\/es\/components\/icon\/assets\/(\w+)';$/gm)].map((match) => match[1]);
    expect(files).toHaveLength(Object.keys(BUNDLED_ICONS).length);
    expect(new Set(files).size).toBe(files.length);
    // Each file is the file of its icon in the icon map of EUI.
    expect(listSource.match(/\/icon\/assets\//g)).toHaveLength(files.length);
  });
});
