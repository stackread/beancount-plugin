import type { Plugin } from 'vite';

/**
 * Leaves three parts out of the page build: the languages of `refractor`, the data of the time
 * zones of `moment-timezone` except UTC, and the icons of EUI outside the list
 * `src/app/bundledIcons.ts`.
 */
export function pageCuts(): Plugin;

/** The code of `refractor/core.js` without the languages that it registers itself. */
export function coreWithoutLanguages(code: string): string;

/** The code of the icon map of EUI (`icon_map.js`) without an `import()` of an icon file. */
export function iconMapWithoutLoaders(code: string): string;

/**
 * The names of the icon files of EUI in the bundle, sorted. Throws when the bundle holds an icon
 * file that the list of the page does not import, or when it does not hold the list.
 */
export function bundledIconFiles(moduleIds: string[], importsOf: (id: string) => readonly string[]): string[];
