// The list of the icons of the page (src/app/bundledIcons.ts, spec #455, Q11). The page build holds
// only the icons of the list, so an icon outside the list stays empty in the shipped page.
// `iconFindings` below fails for app code that names such an icon. An icon that only an EUI
// component names is not in the app code: `tools/check.sh --page-run` finds it.
import { ICON_TYPES } from '@elastic/eui';
import { describe, expect, it } from 'vitest';
import iconMap from '../../node_modules/@elastic/eui/es/components/icon/icon_map.js?raw';
import { APP_ICONS, BUNDLED_ICONS, ERROR_ICON, EUI_ICONS } from './bundledIcons';
import listSource from './bundledIcons.ts?raw';

/** One entry of the icon map of EUI: the name of an icon and the name of its file. */
const ICON_MAP_ENTRY = /^ {2}(\w+): (?:withMetadata\()?function ?\w*\(\) \{\n {4}return import\('\.\/assets\/([\w.-]+)'\);/gm;
/** One import of the list: the name of the import and the name of the icon file. */
const LIST_IMPORT = /^import \{ icon as (\w+) \} from '@elastic\/eui\/es\/components\/icon\/assets\/([\w.-]+)';$/gm;

// The text of each source file of src/, by its path from this folder: "./App.tsx", "../main.tsx".
const SOURCES = import.meta.glob<string>(['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The folders and files that the page build does not hold: the demo data, the catalog page, the helpers of the tests. */
const NOT_IN_PAGE = /^(demo\/|catalog\/|test\/|katalog\.tsx$)/;
const LIST = 'src/app/bundledIcons.ts';

/** A string literal with a name: 'sortUp'. Not a sign as '↓' and not a text with a space. */
const NAME = /(['"])([A-Za-z]\w*)\1/g;
/** The key or the attribute of an icon, up to its value: `iconType=`, `icon: `. */
const ICON_KEY = /(?<![\w$.])(?:iconType|icon)\s*[=:]\s*/g;
/**
 * `timelineAvatar` of a comment of `EuiCommentList`, up to a string: the name of an icon. Its
 * value can also be an element, for example a spinner.
 */
const AVATAR_KEY = /(?<![\w$.])timelineAvatar\s*[=:]\s*(?=['"])/g;
/** A tag of an EUI component whose `type` is an icon. */
const ICON_TAG = /<(?:EuiIcon|EuiIconTip)\b[^<]*?(?<![\w$])type\s*=\s*/g;
/** A constant for an icon: `ERROR_ICON = `, `const ICON_MENU: EuiIconType = `, `x: EuiIconType = `. */
const ICON_CONSTANT = /(?:\b[A-Z][A-Z_]*_ICON|\bICON_[A-Z_]+|:\s*EuiIconType)(?:\s*:\s*\w+)?\s*=\s*/g;
/** A function that gives an icon: `function changeIcon(…): EuiIconType {` up to its closing brace. */
const ICON_FUNCTION = /\):\s*EuiIconType\s*\{[\s\S]*?\n\}/g;

/** The end of the value that starts at `start`: one literal, one `{…}`, or the text up to `,`, `}` or the end of the line. */
function valueEnd(code: string, start: number): number {
  const first = code[start];
  if (first === "'" || first === '"') return code.indexOf(first, start + 1) + 1 || code.length;
  if (first === '{') {
    let depth = 0;
    for (let index = start; index < code.length; index += 1) {
      if (code[index] === '{') depth += 1;
      if (code[index] === '}' && (depth -= 1) === 0) return index + 1;
    }
    return code.length;
  }
  const end = code.slice(start).search(/[,}\n]/);
  return end === -1 ? code.length : start + end;
}

/**
 * The icons that the text of a file names, each with its line. A name counts in these places: the
 * value of `iconType` or `icon`, a string as `timelineAvatar`, the `type` of `EuiIcon` or `EuiIconTip`, a
 * constant for an icon (`…_ICON`, `ICON_…`, the type `EuiIconType`) and a function with the result
 * `EuiIconType`. A new prop of EUI that takes the name of an icon needs its own pattern here.
 */
export function namedIcons(text: string): { name: string; line: number }[] {
  // A comment can name an icon. Only code counts.
  const code = text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
  const ranges: [number, number][] = [];
  for (const pattern of [ICON_KEY, AVATAR_KEY, ICON_TAG, ICON_CONSTANT]) {
    for (const match of code.matchAll(pattern)) {
      const start = match.index + match[0].length;
      ranges.push([start, valueEnd(code, start)]);
    }
  }
  for (const match of code.matchAll(ICON_FUNCTION)) ranges.push([match.index, match.index + match[0].length]);
  const found = new Map<number, string>();
  for (const [start, end] of ranges) {
    for (const match of code.slice(start, end).matchAll(NAME)) {
      // A literal after `===` or `!==` is a value that the code compares, not an icon.
      if (!/[=!]==?\s*$/.test(code.slice(start, start + match.index))) found.set(start + match.index, match[2]);
    }
  }
  return [...found.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, name]) => ({ name, line: code.slice(0, index).split('\n').length }));
}

/**
 * The findings for the text of one file of src/, for example "app/App.tsx": one for each icon that
 * the file names and the list `bundled` does not have.
 */
export function iconFindings(file: string, text: string, bundled: readonly string[]): string[] {
  if (NOT_IN_PAGE.test(file)) return [];
  return namedIcons(text)
    .filter(({ name }) => !bundled.includes(name))
    .map(({ name, line }) => `${file}:${line} names the icon "${name}". The page does not hold it: add it to the list ${LIST}.`);
}

const bundled = Object.keys(BUNDLED_ICONS);
const files = Object.entries(SOURCES).map(([path, text]) => [path.replace(/^\.\.\//, '').replace(/^\.\//, 'app/'), text] as const);

describe('the list of the icons of the page (spec #455, Q11)', () => {
  it('has each icon that the app code names', () => {
    expect(files.length).toBeGreaterThan(50);
    expect(files.map(([path]) => path)).toContain('app/bundledIcons.ts');
    expect(files.flatMap(([path, text]) => iconFindings(path, text, bundled))).toEqual([]);
  });

  it('has the icon of the error states: it shows without a request, also when the server gives no answer', () => {
    expect(bundled).toContain(ERROR_ICON);
  });

  it('has only icons of EUI, each one time', () => {
    expect(bundled.filter((name) => !(ICON_TYPES as string[]).includes(name))).toEqual([]);
    expect(Object.keys(APP_ICONS).filter((name) => name in EUI_ICONS)).toEqual([]);
    expect(bundled).toHaveLength(Object.keys(APP_ICONS).length + Object.keys(EUI_ICONS).length);
    // Two names of one file are one icon file in the page: the list has one name for each file.
    expect(new Set(Object.values(BUNDLED_ICONS)).size).toBe(bundled.length);
  });

  it('imports for each name the file that EUI loads for this name', () => {
    // The name of an icon and the name of its file can differ: `list` is the file `list_bullet`.
    const fileOfName = new Map([...iconMap.matchAll(ICON_MAP_ENTRY)].map((match) => [match[1], match[2]]));
    expect(fileOfName.size).toBe(ICON_TYPES.length);
    const fileOfImport = new Map([...listSource.matchAll(LIST_IMPORT)].map((match) => [match[1], match[2]]));
    const wrong = bundled.filter((name) => {
      // A reserved word has another name for its import: `return: returnIcon`.
      const imported = new RegExp(`\\b${name}: (\\w+),`).exec(listSource)?.[1] ?? name;
      return fileOfImport.get(imported) !== fileOfName.get(name);
    });
    expect(wrong).toEqual([]);
    expect(fileOfImport.size).toBe(bundled.length);
  });

  it('has no icon in the group of the app that the app code does not name', () => {
    const named = new Set(files.filter(([path]) => !NOT_IN_PAGE.test(path)).flatMap(([, text]) => namedIcons(text).map(({ name }) => name)));
    expect(Object.keys(APP_ICONS).filter((name) => !named.has(name))).toEqual([]);
  });

  it('fails for app code that names an icon outside the list, with the icon, the file and the list', () => {
    const finding = (file: string, line: number, name: string) =>
      `${file}:${line} names the icon "${name}". The page does not hold it: add it to the list src/app/bundledIcons.ts.`;
    const list = ['warning', 'check'];
    expect(iconFindings('app/Page.tsx', '<EuiButton iconType="rocket" />', list)).toEqual([finding('app/Page.tsx', 1, 'rocket')]);
    expect(iconFindings('app/Page.tsx', "\n<EuiIcon\n  size=\"s\"\n  type={open ? 'check' : 'arrowRight'}\n/>", list)).toEqual([
      finding('app/Page.tsx', 4, 'arrowRight'),
    ]);
    expect(iconFindings('app/menu.ts', "const group = { label: 'Plan', icon: 'flag', links: [] };", list)).toEqual([finding('app/menu.ts', 1, 'flag')]);
    expect(iconFindings('list/ListTable.tsx', "const ICON_MENU: EuiIconType = 'eye';", list)).toHaveLength(1);
    expect(iconFindings('tree/accountToken.tsx', "export const UNITS_ICON = 'chartLine';", list)).toHaveLength(1);
    expect(iconFindings('trend/Change.tsx', "function icon(up: boolean): EuiIconType {\n  if (up) return 'sortUp';\n  return 'check';\n}\n", list)).toEqual([
      finding('trend/Change.tsx', 2, 'sortUp'),
    ]);
    expect(iconFindings('budget/Page.tsx', "<EuiIconTip type='comment' content={note} />", list)).toHaveLength(1);
    expect(iconFindings('budget/Page.tsx', "<EuiCallOut iconType={isLate ? 'clock' : undefined} />", list)).toHaveLength(1);
    expect(iconFindings('chat/Chat.tsx', "const comment = { timelineAvatar: 'clock', timelineAvatarAriaLabel: label };", list)).toEqual([
      finding('chat/Chat.tsx', 1, 'clock'),
    ]);
  });

  it('passes for an icon of the list, and for a name that is not an icon', () => {
    const list = ['warning', 'check'];
    expect(iconFindings('app/Page.tsx', '<EuiCallOut color="danger" iconType="warning" title="Fehler" />', list)).toEqual([]);
    // The value of the next key, a sign, a text, a different `type` and a comment are not icons.
    expect(iconFindings('tree/token.ts', "const token = { iconType: 'check', color: 'euiColorVis0', shape: 'square' };", list)).toEqual([]);
    expect(iconFindings('kennzahlen/cards.ts', "const extra = { value: 'Mehr Schulden', icon: '↓' };", list)).toEqual([]);
    expect(iconFindings('app/Page.tsx', '<EuiFlyout type="push"><EuiDescriptionList type="column" /></EuiFlyout>', list)).toEqual([]);
    expect(iconFindings('app/Page.tsx', "// EUI 124 has no icon `iInCircle`: iconType='iInCircle'.", list)).toEqual([]);
    expect(iconFindings('app/Page.tsx', "<EuiButton iconType={action.iconType} onClick={() => open('rocket')} />", list)).toEqual([]);
    expect(iconFindings('chat/Chat.tsx', "<EuiBadge iconType={state === 'waiting' ? 'check' : undefined} />", list)).toEqual([]);
    expect(iconFindings('chat/Chat.tsx', 'const comment = { timelineAvatar: <EuiLoadingSpinner size="l" aria-label={label} /> };', list)).toEqual([]);
  });

  it('leaves out the files that the page build does not hold', () => {
    const text = '<EuiButton iconType="rocket" />';
    for (const file of ['catalog/IconPage.tsx', 'demo/plan.ts', 'test/render.tsx', 'katalog.tsx']) {
      expect(iconFindings(file, text, [])).toEqual([]);
    }
    expect(iconFindings('main.tsx', text, [])).toHaveLength(1);
  });
});
