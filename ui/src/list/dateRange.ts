// The range of a date column in the search text (TB-13, FL-8, H-34, spec #451): the conditions of
// the field, for example `datum>=01.11.2026 datum<=30.11.2026`, as one range of days, and back.
// Pure functions, no EUI component: DateControl.tsx shows the button.
// Rules: H-34 (a control changes only the conditions of its field), FL-8 (the ranges and their
// words), H-30 (a month as "11.2026"), F-10 (the range as text).
import { actualRanges } from '../budget/period';
import { formatDate, formatDayRange, formatMonth, formatMonthRange } from '../format';
import { addDays, daysIn, HORIZONS, horizonEndFrom, horizonLabel } from '../report/forecast';
import { dateValue, replaceClauses, scanQuery, type QueryField, type QueryToken } from './querySyntax';
import type { DateSetting } from './types';

/** The unit of a date column: a day "2026-11-18" or a whole month "2026-11". */
export type DateUnit = 'day' | 'month';

/** A range of days. Each end is an ISO day, or `null` for an open end. */
export interface DateRange {
  from: string | null;
  to: string | null;
}

export const NO_RANGE: DateRange = { from: null, to: null };

/** One range of the date button: a range with a name. It has whole months. */
export interface NamedRange {
  id: string;
  label: string;
  range: { from: string; to: string };
}

/** The field of the search syntax and the unit of the date column of a table. */
export interface DateField<T> {
  fields: Array<QueryField<T>>;
  field: QueryField<T>;
  unit: DateUnit;
}

/** What the search text says about the date. */
export interface DateCondition {
  /** The range of the conditions that the button can read. Without one, both ends are open. */
  range: DateRange;
  /**
   * The text has a condition of the date that is not one range: in parentheses, with a minus, or
   * two conditions that exclude each other. The button shows "Eigene Bedingung".
   */
  isCustom: boolean;
  /** "Zeitraum zurücksetzen" has a condition to remove. */
  canReset: boolean;
}

/** The text of the button for a condition that is not one range. */
export const CUSTOM_CONDITION = 'Eigene Bedingung';

/** "2026-11" or "2026-11-18" gives "2026-11-01". */
export const firstDayOf = (month: string): string => `${month.slice(0, 7)}-01`;

/** "2026-11" or "2026-11-18" gives "2026-11-30". */
export function lastDayOf(month: string): string {
  return `${month.slice(0, 7)}-${daysIn(Number(month.slice(0, 4)), Number(month.slice(5, 7)))}`;
}

type Clause<T> = Extract<QueryToken<T>, { type: 'clause' }>;

const clausesOf = <T>(text: string, { fields, field }: DateField<T>): Array<Clause<T>> =>
  scanQuery(text, fields).tokens.filter((token): token is Clause<T> => token.type === 'clause' && token.field === field);

/** A condition that the button reads and replaces: outside of parentheses, without a minus, with one value. */
const isReadable = <T>(clause: Clause<T>) => clause.depth === 0 && !clause.negated && !clause.isGroup;

/** The first and the last day of a typed date: a day, a month ("2026-11") or a year ("2026"). */
function periodOf(iso: string): { first: string; last: string } {
  if (iso.length === 10) return { first: iso, last: iso };
  if (iso.length === 7) return { first: firstDayOf(iso), last: lastDayOf(iso) };
  return { first: `${iso}-01-01`, last: `${iso}-12-31` };
}

/** The days that one condition finds. The syntax compares `>=` and `<` with the first day of a period, `>` and `<=` with the last. */
function daysOf<T>({ operator, values }: Clause<T>): DateRange {
  const iso = dateValue(values[0] ?? '');
  // The end user still types the value: no condition yet.
  if (iso === null) return NO_RANGE;
  const { first, last } = periodOf(iso);
  switch (operator) {
    case '>=':
      return { from: first, to: null };
    case '>':
      return { from: addDays(last, 1), to: null };
    case '<=':
      return { from: null, to: last };
    case '<':
      return { from: null, to: addDays(first, -1) };
    default:
      return { from: first, to: last };
  }
}

/** The search compares a month as its first day, so `monat>=15.04.2026` starts with Mai. */
function wholeMonths({ from, to }: DateRange): DateRange {
  return {
    from: from === null || from.slice(8) === '01' ? from : addDays(lastDayOf(from), 1),
    to: to === null ? null : lastDayOf(to),
  };
}

/** The condition of the date in the search text. A typed condition counts too (H-34). */
export function readDateCondition<T>(text: string, dateField: DateField<T>): DateCondition {
  const clauses = clausesOf(text, dateField);
  let range = NO_RANGE;
  for (const clause of clauses.filter(isReadable)) {
    const { from, to } = daysOf(clause);
    range = {
      from: from !== null && (range.from === null || from > range.from) ? from : range.from,
      to: to !== null && (range.to === null || to < range.to) ? to : range.to,
    };
  }
  if (dateField.unit === 'month') range = wholeMonths(range);
  const isEmpty = range.from !== null && range.to !== null && range.from > range.to;
  return {
    range: isEmpty ? NO_RANGE : range,
    isCustom: isEmpty || clauses.some((clause) => !isReadable(clause) && clause.values.some((value) => dateValue(value) !== null)),
    canReset: clauses.some((clause) => clause.depth === 0),
  };
}

/**
 * The search text with the range: `datum>=01.11.2026 datum<=30.11.2026`, or `monat>=04.2026
 * monat<=06.2026`. It replaces only the conditions that the button can read.
 */
export function writeDateRange<T>(text: string, dateField: DateField<T>, { from, to }: DateRange): string {
  const clauses = clausesOf(text, dateField).filter(isReadable);
  const name = clauses[0]?.name ?? dateField.field.name;
  const value = (day: string) => (dateField.unit === 'month' ? formatDate(day).slice(3) : formatDate(day));
  const written = [
    ...(from === null ? [] : [`${name}>=${value(from)}`]),
    ...(to === null ? [] : [`${name}<=${value(to)}`]),
  ].join(' ');
  return replaceClauses(text, clauses, written);
}

/**
 * The search text without the conditions of the date. A condition in parentheses stays: it is a
 * part of a different condition.
 */
export function clearDateConditions<T>(text: string, dateField: DateField<T>): string {
  return replaceClauses(text, clausesOf(text, dateField).filter((clause) => clause.depth === 0), '');
}

/**
 * The ranges of a direction for the running day (FL-8). The past has the ranges of the period
 * control, and a coming range ends on the last day of the forecast with the same name.
 */
export function namedRanges({ direction, today }: Pick<DateSetting<unknown>, 'direction' | 'today'>): NamedRange[] {
  if (direction === 'coming') {
    return HORIZONS.map((months) => ({
      id: `naechste-${months}-monate`,
      label: horizonLabel(months),
      range: { from: firstDayOf(today), to: horizonEndFrom(today, months) },
    }));
  }
  return actualRanges(today.slice(0, 7)).map(({ id, label, period }) => ({
    id,
    label,
    range: { from: firstDayOf(period.from), to: lastDayOf(period.to) },
  }));
}

/** The ranges that have at least one of `dates`. A range has whole months, so a month counts like a day. */
export function rangesWithRows(ranges: NamedRange[], dates: string[]): NamedRange[] {
  return ranges.filter(({ range }) => dates.some((date) => date.slice(0, 7) >= range.from.slice(0, 7) && date.slice(0, 7) <= range.to.slice(0, 7)));
}

export const isSameRange = (a: DateRange, b: DateRange): boolean => a.from === b.from && a.to === b.to;

/** The range after a change of its first day. A first day after the last day moves the last day too. */
export function withFirst(range: DateRange, from: string | null, unit: DateUnit): DateRange {
  const isAfter = from !== null && range.to !== null && from > range.to;
  return { from, to: isAfter ? (unit === 'month' ? lastDayOf(from) : from) : range.to };
}

/** The range after a change of its last day. A last day before the first day moves the first day too. */
export function withLast(range: DateRange, to: string | null, unit: DateUnit): DateRange {
  const isBefore = to !== null && range.from !== null && to < range.from;
  return { from: isBefore ? (unit === 'month' ? firstDayOf(to) : to) : range.from, to };
}

/** The range as text (F-10): "01.11.–30.11.2026", "ab 01.11.2026", "November 2026–Jänner 2027". `null` without a range. */
export function dateRangeText({ from, to }: DateRange, unit: DateUnit): string | null {
  const one = unit === 'month' ? formatMonth : formatDate;
  if (from === null) return to === null ? null : `bis ${one(to)}`;
  if (to === null) return `ab ${one(from)}`;
  if (unit === 'day') return formatDayRange(from, to);
  return from.slice(0, 7) === to.slice(0, 7) ? formatMonth(from) : formatMonthRange(from, to);
}
