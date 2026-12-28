// The plugin of the page build (scripts/pageCuts.mjs). `tools/check.sh --page-run` opens the pages
// of a build with the plugin in Chromium.
import core from 'refractor/core.js?raw';
import { coreWithoutLanguages, pageCuts } from '../../scripts/pageCuts.mjs';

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
};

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
    const bundle = (id: string) => ({ 'assets/index.js': { type: 'chunk', modules: { '/x/src/main.tsx': {}, [id]: {} } } });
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
});
