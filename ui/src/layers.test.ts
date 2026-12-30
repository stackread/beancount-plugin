// The check "a page has no fetch" (spec #71 Q28): only the client (src/api/) calls
// `fetch`, and only the client and the data layer (src/data/) call `callTool`.
// So the way to the server can change without a change of a page.
// The check "the page build has no demo data" (spec #455, Q5) is `demoFindings` below.
import { describe, expect, it } from 'vitest';

// The text of each source file of src/, by its path: "./app/App.tsx". Vite reads the files.
const SOURCES = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./**/*.test.ts', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The call of a function with this name: "fetch(", "window.fetch (", not "refetch(" or "x.fetchAll(". */
function calls(name: string): RegExp {
  return new RegExp(`(?<![\\w$])${name}\\s*\\(`);
}

const RULES = [
  { call: 'fetch', allowed: ['api'], advice: 'Call the tool in src/api/client.ts and read it through src/data/.' },
  { call: 'callTool', allowed: ['api', 'data'], advice: 'Add a method to DataSource in src/data/ and read it with useBookData.' },
];

const CLIENT_LAYERS = ['api', 'data'];
/** An import from the client: "from '../api/client'". */
const CLIENT_IMPORT = /from\s+['"][^'"]*api\/client['"]/;

/**
 * The findings for the text of one file of src/, for example "app/App.tsx": one for each line with
 * a call that the layer of the file does not allow.
 */
export function layerFindings(file: string, text: string): string[] {
  const folder = file.split('/')[0];
  // A comment can name a function. Only code counts.
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const lines = code.split('\n');
  const callFindings = RULES.filter((rule) => !rule.allowed.includes(folder)).flatMap((rule) =>
    lines
      .map((line, index) => (calls(rule.call).test(line) ? `${file}:${index + 1} calls ${rule.call}(. ${rule.advice}` : ''))
      .filter((finding) => finding !== ''),
  );
  // An import of the client under a different name is also a finding. A type import is not.
  const importFindings = CLIENT_LAYERS.includes(folder)
    ? []
    : lines
        .map((line, index) =>
          CLIENT_IMPORT.test(line) && !/^\s*(import|export)\s+type\b/.test(line)
            ? `${file}:${index + 1} imports src/api/client. Read the book through src/data/.`
            : '',
        )
        .filter((finding) => finding !== '');
  return [...callFindings, ...importFindings];
}

// The check "the page build has no demo data" (spec #455, Q5): a module of the page build does not
// import src/demo/ or src/data/demoSource.ts. The build drops only an import() behind the dev mode.
/** The folders and files that the page build does not hold: the demo data, the catalog page, the helpers of the tests. */
const NOT_IN_PAGE = /^(demo\/|catalog\/|test\/|katalog\.tsx$|data\/demoSource\.ts$)/;
/**
 * The path of an import of the demo data: "../demo/plan", "./data/demoSource". Also a path into
 * src/catalog/ or src/test/: their files import the demo data.
 */
const DEMO_PATH = /['"][^'"]*(\/(demo|catalog|test)\/[^'"]*|\/demoSource)['"]/;
const DEV_GUARD = 'import.meta.env.DEV';

/**
 * The findings for the text of one file of src/: one for each line that imports the demo data.
 * Not a finding: a type import, and an `import()` in a line with the guard `import.meta.env.DEV`.
 */
export function demoFindings(file: string, text: string): string[] {
  if (NOT_IN_PAGE.test(file)) return [];
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  return code
    .split('\n')
    .map((line, index) => {
      if (!DEMO_PATH.test(line) || /^\s*(import|export)\s+type\b/.test(line)) return '';
      // "!import.meta.env.DEV" is the page build, not the dev mode.
      const guarded = /(?<![\w$.])import\s*\(/.test(line) && line.includes(DEV_GUARD) && !line.includes(`!${DEV_GUARD}`);
      return guarded
        ? ''
        : `${file}:${index + 1} imports the demo data. The page build must not hold it: use import() in a line with ${DEV_GUARD}.`;
    })
    .filter((finding) => finding !== '');
}

describe('layers of the app', () => {
  it('finds no fetch( outside src/api/ and no callTool( outside src/api/ and src/data/', () => {
    const files = Object.entries(SOURCES);
    expect(files.length).toBeGreaterThan(50);
    expect(files.map(([path]) => path)).toContain('./api/client.ts');
    const findings = files.flatMap(([path, text]) => layerFindings(path.replace(/^\.\//, ''), text));
    expect(findings).toEqual([]);
  });

  it('fails for a fetch( in a file of src/app/', () => {
    const page = "export function Page() {\n  void fetch('/mcp');\n  return null;\n}\n";
    expect(layerFindings('app/Page.tsx', page)).toEqual([expect.stringContaining('app/Page.tsx:2 calls fetch(')]);
    expect(layerFindings('app/Page.tsx', 'const x = window.fetch (url);')).toHaveLength(1);
    expect(layerFindings('data/httpSource.ts', page)).toHaveLength(1);
    expect(layerFindings('main.tsx', page)).toHaveLength(1);
  });

  it('fails for a callTool( in a file of src/app/, and not in src/data/', () => {
    const page = "const rules = await callTool('list_rules');";
    expect(layerFindings('app/RegelnPage.tsx', page)).toEqual([expect.stringContaining('calls callTool(')]);
    expect(layerFindings('data/httpSource.ts', page)).toEqual([]);
    expect(layerFindings('api/client.ts', "await fetch('/mcp'); callTool('book_version');")).toEqual([]);
  });

  it('fails for an import of the client outside src/api/ and src/data/, and not for a type import', () => {
    const page = "import { callTool as call } from '../api/client';";
    expect(layerFindings('app/Page.tsx', page)).toEqual([expect.stringContaining('app/Page.tsx:1 imports src/api/client')]);
    expect(layerFindings('data/httpSource.ts', page)).toEqual([]);
    expect(layerFindings('app/Page.tsx', "import type { ToolErrorKind } from '../api/client';")).toEqual([]);
  });

  it('finds a call after a URL in the same line', () => {
    expect(layerFindings('app/Page.tsx', "const url = 'http://127.0.0.1/mcp'; void fetch(url);")).toHaveLength(1);
  });

  it('finds no import of the demo data in a module of the page build (spec #455, Q5)', () => {
    const files = Object.entries(SOURCES);
    expect(files.map(([path]) => path)).toContain('./data/demoSource.ts');
    expect(files.flatMap(([path, text]) => demoFindings(path.replace(/^\.\//, ''), text))).toEqual([]);
  });

  it('fails for an import of src/demo/ or demoSource without the guard of the dev mode', () => {
    const finding = (file: string) => [expect.stringContaining(`${file}:1 imports the demo data`)];
    expect(demoFindings('app/App.tsx', "import { demoSource } from '../data/demoSource';")).toEqual(finding('app/App.tsx'));
    expect(demoFindings('budget/OverviewPage.tsx', "import { demoHousehold } from '../demo/haushalt';")).toEqual(finding('budget/OverviewPage.tsx'));
    expect(demoFindings('main.tsx', "const source = import('./data/demoSource');")).toEqual(finding('main.tsx'));
    expect(demoFindings('main.tsx', "export { demoSource } from './data/demoSource';")).toEqual(finding('main.tsx'));
    expect(demoFindings('app/App.tsx', "import { FakeSource } from '../test/fakeSource';")).toEqual(finding('app/App.tsx'));
    expect(demoFindings('app/App.tsx', "import { TrendPage } from '../catalog/TrendPage';")).toEqual(finding('app/App.tsx'));
    expect(demoFindings('main.tsx', "const source = !import.meta.env.DEV ? import('./data/demoSource') : httpSource;")).toEqual(finding('main.tsx'));
    // A static import in a line with the guard is still in the page build.
    expect(demoFindings('main.tsx', "import { demoSource } from './data/demoSource'; if (import.meta.env.DEV) use(demoSource);")).toHaveLength(1);
  });

  it('allows the import() behind the dev mode, a type import, a comment and the files outside the page build', () => {
    const guarded = "const source = import.meta.env.DEV ? import('./data/demoSource') : httpSource;";
    expect(demoFindings('main.tsx', guarded)).toEqual([]);
    expect(demoFindings('app/Page.tsx', "import type { Buchung } from '../demo/buchungen';")).toEqual([]);
    expect(demoFindings('app/Page.tsx', "// The demo source is in '../data/demoSource'.")).toEqual([]);
    const fixed = "import { demoHousehold } from '../demo/haushalt';";
    for (const file of ['demo/plan.ts', 'catalog/TrendPage.tsx', 'test/fakeSource.ts', 'katalog.tsx', 'data/demoSource.ts']) {
      expect(demoFindings(file, fixed)).toEqual([]);
    }
  });

  it('does not count a comment or a different name', () => {
    const text = '// A page has no fetch( and no callTool(.\n/* fetch(url) */\nrefetch();\nsource.fetchAll();\nprefetch ();\n';
    expect(layerFindings('app/Page.tsx', text)).toEqual([]);
  });
});
