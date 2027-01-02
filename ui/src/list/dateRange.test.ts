// Tests of the range of a date column in the search text (spec #451, "Date control").
import { describe, expect, it } from 'vitest';
import { horizonEnd } from '../report/forecast';
import type { Book } from '../report/types';
import {
  clearDateConditions,
  dateRangeText,
  namedRanges,
  rangesWithRows,
  readDateCondition,
  withFirst,
  withLast,
  writeDateRange,
  type DateField,
} from './dateRange';
import { executeQuery, parseQuery, queryFields } from './querySyntax';
import type { SearchSchema } from './types';

interface Row {
  date: string | null;
  month: string;
  payee: string;
}

const schema: SearchSchema<Row> = {
  texts: { singular: 'Zeile', plural: 'Zeilen', searchPlaceholder: 'Zeilen durchsuchen' },
  columns: [
    { field: 'date', name: 'Datum', type: 'date' },
    { field: 'month', name: 'Monat', type: 'month' },
    { field: 'payee', name: 'Empfänger', type: 'text' },
  ],
  searchFields: ['payee'],
};
const fields = queryFields(schema);
const day: DateField<Row> = { fields, field: fields[0], unit: 'day' };
const month: DateField<Row> = { fields, field: fields[1], unit: 'month' };

describe('readDateCondition', () => {
  it.each([
    ['', null, null],
    ['supermarkt', null, null],
    ['datum>=01.11.2026 datum<=30.11.2026', '2026-11-01', '2026-11-30'],
    ['datum>=01.11.2026', '2026-11-01', null],
    ['datum>11.2026', '2026-12-01', null],
    ['datum<01.11.2026', null, '2026-10-31'],
    ['datum<=2025', null, '2025-12-31'],
    ['datum:02.2028', '2028-02-01', '2028-02-29'],
    ['datum=2026', '2026-01-01', '2026-12-31'],
    ['DATUM:7.12.2026 supermarkt', '2026-12-07', '2026-12-07'],
    ['datum:2026 datum>=01.03.2026 datum<=01.11.2026', '2026-03-01', '2026-11-01'],
    // The value is not complete: no condition yet.
    ['datum>=', null, null],
    ['datum>=01.1', null, null],
    ['-datum:', null, null],
  ])('reads "%s"', (text, from, to) => {
    expect(readDateCondition(text, day)).toMatchObject({ range: { from, to }, isCustom: false });
  });

  it.each([
    ['(datum:11.2026 ODER empfänger:bank)'],
    ['-datum:11.2026'],
    ['datum:(10.2026 ODER 12.2026)'],
    ['datum:10.2026 datum:12.2026'],
    ['datum>=01.12.2026 datum<=30.11.2026'],
  ])('shows "%s" as an own condition', (text) => {
    expect(readDateCondition(text, day).isCustom).toBe(true);
  });

  it.each([
    ['monat>=04.2026 monat<=06.2026', '2026-04-01', '2026-06-30'],
    ['monat:2026', '2026-01-01', '2026-12-31'],
    ['monat>=15.04.2026', '2026-05-01', null],
    ['monat<15.04.2026', null, '2026-04-30'],
  ])('reads whole months in "%s"', (text, from, to) => {
    expect(readDateCondition(text, month)).toMatchObject({ range: { from, to }, isCustom: false });
  });

  // The range of the button and the result of the search agree for each operator and each form.
  const days = ['2025-12-31', '2026-01-01', '2026-10-31', '2026-11-01', '2026-11-15', '2026-11-30', '2026-12-01', '2027-01-01'];
  const texts = [':', '=', '>', '>=', '<', '<='].flatMap((operator) =>
    ['15.11.2026', '01.11.2026', '11.2026', '2026'].map((value) => `${operator}${value}`),
  );
  it.each(texts)('finds the same rows as the search for "%s"', (condition) => {
    const rows: Row[] = days.map((date) => ({ date, month: date.slice(0, 7), payee: '' }));
    for (const [dateField, value] of [[day, (row: Row) => row.date!], [month, (row: Row) => `${row.month}-01`]] as const) {
      const text = `${dateField.field.name}${condition}`;
      const parsed = parseQuery(text, fields);
      if (!parsed.ok) throw new Error(parsed.message);
      const { range, isCustom } = readDateCondition(text, dateField);
      const inRange = isCustom ? [] : rows.filter((row) => (range.from ?? '') <= value(row) && value(row) <= (range.to ?? '9'));
      expect(inRange).toEqual(executeQuery(parsed.query, rows, fields, []));
    }
  });
});

describe('writeDateRange', () => {
  const november = { from: '2026-11-01', to: '2026-11-30' };
  it.each([
    ['', 'datum>=01.11.2026 datum<=30.11.2026'],
    ['supermarkt', 'supermarkt datum>=01.11.2026 datum<=30.11.2026'],
    ['datum:2025 supermarkt  nord datum<12.2025', 'datum>=01.11.2026 datum<=30.11.2026 supermarkt  nord'],
    ['-datum:24.11.2026', '-datum:24.11.2026 datum>=01.11.2026 datum<=30.11.2026'],
    ['(datum:10.2026 ODER bank) datum:2026', '(datum:10.2026 ODER bank) datum>=01.11.2026 datum<=30.11.2026'],
    ['datum>=', 'datum>=01.11.2026 datum<=30.11.2026'],
  ])('writes the range into "%s"', (text, expected) => {
    expect(writeDateRange(text, day, november)).toBe(expected);
  });

  it('writes months for a column of months, and one condition for an open end', () => {
    expect(writeDateRange('', month, { from: '2026-04-01', to: '2026-06-30' })).toBe('monat>=04.2026 monat<=06.2026');
    expect(writeDateRange('datum:2026', day, { from: null, to: '2026-06-30' })).toBe('datum<=30.06.2026');
    expect(writeDateRange('datum:2026 bank', day, { from: null, to: null })).toBe('bank');
  });
});

describe('a text with an open parenthesis or an open phrase (H-34)', () => {
  const november = { from: '2026-11-01', to: '2026-11-30' };
  it.each(['(bank ODER', 'empfänger:(bank', '"bank am', 'empfänger:"bank am', 'bank (datum:2025'])('puts the condition before %s', (text) => {
    const written = writeDateRange(text, day, november);
    expect(written).toBe(`datum>=01.11.2026 datum<=30.11.2026 ${text}`);
    expect(readDateCondition(written, day).range).toEqual(november);
    // A second change replaces the condition at its place.
    expect(writeDateRange(written, day, { from: '2026-12-01', to: null })).toBe(`datum>=01.12.2026 ${text}`);
  });

  it('puts the condition after a text with a different error', () => {
    expect(writeDateRange('bank)', day, november)).toBe('bank) datum>=01.11.2026 datum<=30.11.2026');
  });
});

describe('clearDateConditions', () => {
  it.each([
    ['empfänger:bank datum>=01.11.2026 monat:11.2026 datum<=30.11.2026', 'empfänger:bank monat:11.2026', true],
    ['bank -datum:11.2026 datum:(10.2026 ODER 12.2026)', 'bank', true],
    // A part of a different condition stays.
    ['(datum:10.2026 ODER bank)', '(datum:10.2026 ODER bank)', false],
    ['bank', 'bank', false],
  ])('removes only the conditions of the date of "%s"', (text, expected, canReset) => {
    expect(clearDateConditions(text, day)).toBe(expected);
    expect(readDateCondition(text, day).canReset).toBe(canReset);
  });
});

describe('the ranges (FL-8)', () => {
  it('has the ranges of the past from the running day', () => {
    expect(namedRanges({ direction: 'past', today: '2026-02-13' }).map(({ label, range }) => [label, range.from, range.to])).toEqual([
      ['Dieser Monat', '2026-02-01', '2026-02-28'],
      ['Letzter Monat', '2026-01-01', '2026-01-31'],
      ['Dieses Jahr', '2026-01-01', '2026-02-28'],
      ['Letztes Jahr', '2025-01-01', '2025-12-31'],
      ['Letzte 12\u00a0Monate', '2025-03-01', '2026-02-28'],
    ]);
  });

  it('has the coming ranges from the first day of the running month to the end of the forecast', () => {
    const ranges = namedRanges({ direction: 'coming', today: '2026-12-13' });
    expect(ranges.map(({ label, range }) => [label, range.from, range.to])).toEqual([
      ['Nächste 3\u00a0Monate', '2026-12-01', '2027-03-31'],
      ['Nächste 6\u00a0Monate', '2026-12-01', '2027-06-30'],
      ['Nächste 12\u00a0Monate', '2026-12-01', '2027-12-31'],
    ]);
    expect(ranges[1].range.to).toBe(horizonEnd({ year: 2026, today: '2026-12-13' } as Book, 6));
  });

  it('offers only a range with a row', () => {
    const ranges = namedRanges({ direction: 'past', today: '2026-12-13' });
    const labels = (dates: string[]) => rangesWithRows(ranges, dates).map(({ id }) => id);
    expect(labels(['2026-11-30'])).toEqual(['letzter-monat', 'dieses-jahr', 'letzte-12-monate']);
    expect(labels(['2025-04'])).toEqual(['letztes-jahr']);
    expect(labels([])).toEqual([]);
  });
});

describe('a change of one end', () => {
  it('moves the other end when the first is after the last', () => {
    const range = { from: '2026-11-05', to: '2026-11-20' };
    expect(withFirst(range, '2026-11-10', 'day')).toEqual({ from: '2026-11-10', to: '2026-11-20' });
    expect(withFirst(range, '2026-12-01', 'day')).toEqual({ from: '2026-12-01', to: '2026-12-01' });
    expect(withLast(range, '2026-10-01', 'day')).toEqual({ from: '2026-10-01', to: '2026-10-01' });
    expect(withLast(range, null, 'day')).toEqual({ from: '2026-11-05', to: null });
    expect(withFirst(range, '2026-12-01', 'month')).toEqual({ from: '2026-12-01', to: '2026-12-31' });
    expect(withLast(range, '2026-10-31', 'month')).toEqual({ from: '2026-10-01', to: '2026-10-31' });
  });
});

describe('dateRangeText (F-10)', () => {
  it.each([
    ['2026-11-01', '2026-11-30', '01.11.–30.11.2026', 'November 2026'],
    ['2026-11-01', '2027-01-31', '01.11.2026–31.01.2027', 'November 2026–Jänner 2027'],
    ['2026-11-01', null, 'ab 01.11.2026', 'ab November 2026'],
    [null, '2026-11-30', 'bis 30.11.2026', 'bis November 2026'],
    [null, null, null, null],
  ])('shows %s to %s', (from, to, days, months) => {
    expect(dateRangeText({ from, to }, 'day')).toBe(days);
    expect(dateRangeText({ from, to }, 'month')).toBe(months);
  });

  it('shows one day once', () => {
    expect(dateRangeText({ from: '2026-11-18', to: '2026-11-18' }, 'day')).toBe('18.11.2026');
  });
});
