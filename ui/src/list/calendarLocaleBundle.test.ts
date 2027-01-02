// The locale of the calendar in a build of Vite (spec #451, "German calendar"). Node and Vite take
// different copies of moment, and moment in Node loads a missing locale itself. So only a bundle
// shows that `calendarLocale.ts` registers the locale on the copy that EUI and the charts use.
import { build } from 'vite';
import { expect, it } from 'vitest';

const ENTRY = 'virtual:entry';
const CODE = `
  import eui from 'moment';
  import charts from 'moment-timezone/moment-timezone.js';
  import { CALENDAR_LOCALE } from '/src/list/calendarLocale.ts';
  export const calendar = eui('2026-01-05').locale(CALENDAR_LOCALE).format('dddd, D. MMMM');
  export const firstDay = eui.localeData(CALENDAR_LOCALE).firstDayOfWeek();
  export const axis = charts.utc('2026-01-05').format('dddd, D MMMM');
  export const isOneCopy = eui === charts;
`;

it('gives the calendar German names and keeps the English default of the charts', async () => {
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    plugins: [{ name: 'entry', resolveId: (id) => (id === ENTRY ? id : null), load: (id) => (id === ENTRY ? CODE : null) }],
    build: { write: false, minify: false, rollupOptions: { input: ENTRY, preserveEntrySignatures: 'strict' } },
  });
  const { output } = result as unknown as { output: Array<{ code: string }> };
  const page = await import(/* @vite-ignore */ `data:text/javascript,${encodeURIComponent(output[0].code)}`);
  expect({ ...page }).toEqual({ calendar: 'Montag, 5. Jänner', firstDay: 1, axis: 'Monday, 5 January', isOneCopy: true });
});
