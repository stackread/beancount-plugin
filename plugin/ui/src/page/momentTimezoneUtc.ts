// `moment-timezone` for the shipped page: the code of the package with the zone UTC only (spec
// #455, Q5.2, ticket #491).
//
// The index of `moment-timezone` loads the data of all time zones: 725 kB. Only `@elastic/charts`
// imports the package, and each chart over time sets `timeZone: 'UTC'` (src/chart/TimeChart.tsx).
// The page build gives the import `moment-timezone` this module (scripts/pageCuts.mjs).
// `npm run dev`, `npm run build` and the tests keep the full package. Only the test of this module
// imports it.
//
// Without the data of a zone, `moment.tz(date, zone)` writes "Moment Timezone has no data for
// (zone)" with `console.error` on each call and uses UTC. So a chart with a zone other than UTC
// needs the data of that zone here (plugin/ui/README.md, section "The shipped page").
import moment from 'moment-timezone/moment-timezone.js';

/**
 * The zone UTC in the packed format of `moment-timezone`, as in its `data/packed/latest.json`:
 * name, abbreviation, offset in minutes, no change of the offset. The test compares it with the
 * file.
 */
export const UTC_ZONE = 'Etc/UTC|UTC|0|0||';

/** The name "UTC" is a link to the zone "Etc/UTC", as in `data/packed/latest.json`. */
export const UTC_LINK = 'Etc/UTC|UTC';

moment.tz.add(UTC_ZONE);
moment.tz.link(UTC_LINK);

export default moment;
