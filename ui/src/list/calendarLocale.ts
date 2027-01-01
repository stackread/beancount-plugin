// The Austrian locale of moment for the calendar of EuiDatePicker (CR-1, F-9, spec #451): the month
// names, the weekdays and Monday as the first day. Give `CALENDAR_LOCALE` to the prop `locale`.
// The file in `dist/` is the ES module: it registers the locale on the moment that Vite gives EUI.
// `moment/locale/de-at` registers it on a second copy of moment, and the calendar stays English.
import moment from 'moment';
import 'moment/dist/locale/de-at';

export const CALENDAR_LOCALE = 'de-at';

// moment makes each locale that it registers the global locale. The charts use moment too
// (`@elastic/charts`), so the global locale goes back to the default of moment.
moment.locale('en');
