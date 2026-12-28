import type { Plugin } from 'vite';

/**
 * Leaves the languages of `refractor` and the data of the time zones of `moment-timezone`, except
 * UTC, out of the page build.
 */
export function pageCuts(): Plugin;

/** The code of `refractor/core.js` without the languages that it registers itself. */
export function coreWithoutLanguages(code: string): string;
