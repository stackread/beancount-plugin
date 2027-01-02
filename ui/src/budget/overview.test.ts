// Tests of the month table of the pages "Budget > Übersicht" and "Budget > Forecast" (spec #454:
// D4, D5, D14 to D17): the title of a month column and the configuration of the table.
import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { Book, Category, Transaction } from '../report/types';
import { forecastRows, type ForecastPlan } from './forecast';
import { periodRows } from './model';
import { BOOKED_VIEW, FORECAST_VIEW, monthColumnTitle, monthTable, wholeEuros } from './overview';

const zero = (): number[] => Array<number>(12).fill(0);
const category = (label: string, group: Category['group'], kind: Category['kind'] = 'expense', budget = zero()): Category => ({
  account: `${kind === 'income' ? 'Income' : 'Expenses'}:${label}`,
  label,
  kind,
  group,
  budget,
});
const booking = (date: string, label: string, amount: number, income = false): Transaction => ({
  date,
  account: `${income ? 'Income' : 'Expenses'}:${label}`,
  payee: 'Test',
  amount,
});
const book = (categories: Category[], transactions: Transaction[], year = 2026, today = `${year}-12-31`): Book => ({
  year,
  today,
  openingBalance: 0,
  overdraftLimit: 0,
  categories,
  transactions,
  schedules: [],
  notes: [],
  entries: [],
  events: [],
  accounts: [],
});

const Q1 = { from: '2026-01', to: '2026-03' };

describe('monthColumnTitle (D16, F-9)', () => {
  it('writes the short month name for a period in one year', () => {
    expect(monthColumnTitle('2026-01', false)).toBe('Jän.');
    expect(monthColumnTitle('2026-05', false)).toBe('Mai');
    expect(monthColumnTitle('2026-12', false)).toBe('Dez.');
  });

  it('adds a no-break space and the year with 2 digits for a period across two years', () => {
    expect(monthColumnTitle('2026-01', true)).toBe(`Jän.${NBSP}26`);
    expect(monthColumnTitle('2027-01', true)).toBe(`Jän.${NBSP}27`);
    expect(monthColumnTitle('2009-05', true)).toBe(`Mai${NBSP}09`);
  });
});

describe('wholeEuros: the value of a month cell (D14)', () => {
  it('gives no value for the amount 0, and whole euros for each other amount', () => {
    expect(wholeEuros(0)).toBeNull();
    expect(wholeEuros(1150)).toBe(1150);
    expect(wholeEuros(12.5)).toBe(13);
    expect(wholeEuros(-12.4)).toBe(-12);
  });

  it('gives 0 for an amount that is not 0 and rounds to 0', () => {
    expect(wholeEuros(0.4)).toBe(0);
    expect(wholeEuros(-0.4)).toBe(0);
    expect(Object.is(wholeEuros(-0.4), -0)).toBe(false);
  });
});

describe('monthTable: the columns (D4, D16)', () => {
  const rows = periodRows([book([category('Miete', 'Fixkosten')], [booking('2026-02-03', 'Miete', 900)])], Q1);

  it('has one column for each month of the period and the last column "Summe"', () => {
    const config = monthTable(rows, Q1, BOOKED_VIEW)!;
    expect(config.rowColumnName).toBe('Kategorie');
    expect(config.columns.map((column) => column.name)).toEqual(['Jän.', 'Feb.', 'März', 'Summe']);
    expect(new Set(config.columns.map((column) => column.id)).size).toBe(4);
  });

  it('writes the year into each month title of a period across two years', () => {
    const period = { from: '2025-12', to: '2026-02' };
    const config = monthTable(periodRows([book([category('Miete', 'Fixkosten')], [booking('2026-02-03', 'Miete', 900)])], period), period, BOOKED_VIEW)!;
    expect(config.columns.map((column) => column.name)).toEqual([`Dez.${NBSP}25`, `Jän.${NBSP}26`, `Feb.${NBSP}26`, 'Summe']);
  });

  it('names the value and the period in the caption, and has no status column and no help', () => {
    const config = monthTable(rows, Q1, BOOKED_VIEW)!;
    expect(config.title).toBe('Gebuchte Beträge nach Kategorie und Monat, Jänner–März 2026');
    expect(config.statusColumn ?? 'none').toBe('none');
    expect(config.status).toBeUndefined();
    expect(config.groups.every((group) => group.warning === undefined)).toBe(true);
    expect(config.columns.every((column) => column.help === undefined)).toBe(true);
  });

  it('gives a month column and the first column a narrow width in em (D16, PG-6)', () => {
    const config = monthTable(rows, Q1, BOOKED_VIEW)!;
    expect(config.rowColumnWidth).toBe('14em');
    expect(config.columns.map((column) => column.width)).toEqual(['5.5em', '5.5em', '5.5em', '8em']);
  });

  it('gives no table without a row', () => {
    expect(monthTable([], Q1, BOOKED_VIEW)).toBeNull();
  });
});

describe('monthTable: the rows and the sums (D4, D5, D14, D15)', () => {
  const categories = [
    category('Gehalt', 'Einnahmen', 'income'),
    category('Miete', 'Fixkosten'),
    category('Strom', 'Fixkosten'),
    category('Lebensmittel', 'Variabel'),
  ];
  const transactions = [
    booking('2026-01-28', 'Gehalt', 2000, true),
    booking('2026-02-28', 'Gehalt', 2000.4, true),
    booking('2026-01-03', 'Miete', 900.6),
    booking('2026-02-03', 'Miete', 900.6),
    booking('2026-01-20', 'Strom', 80.6),
    // 0,40 € in each month: each cell rounds to 0, and the period rounds to 1.
    booking('2026-01-05', 'Lebensmittel', 0.4),
    booking('2026-02-05', 'Lebensmittel', 0.4),
    booking('2026-03-05', 'Lebensmittel', 0.4),
  ];
  const config = () => monthTable(periodRows([book(categories, transactions)], Q1), Q1, BOOKED_VIEW)!;
  const group = (name: string) => config().groups.find((item) => item.name === name)!;
  const row = (groupName: string, name: string) => group(groupName).rows.find((item) => item.name === name)!;

  it('has one group for each group of the fixed order, "Einnahmen" first, with its categories', () => {
    expect(config().groups.map((item) => [item.id, item.rows.map((category) => category.name)])).toEqual([
      ['Einnahmen', ['Gehalt']],
      ['Fixkosten', ['Miete', 'Strom']],
      ['Variabel', ['Lebensmittel']],
    ]);
    expect(row('Fixkosten', 'Miete').nameTooltip).toBe('Expenses:Miete');
  });

  it('shows the amount of each month in whole euros, and no value for a month with the amount 0', () => {
    expect(row('Fixkosten', 'Miete').values).toEqual([901, 901, null, 1801]);
    expect(row('Fixkosten', 'Strom').values).toEqual([81, null, null, 81]);
    expect(row('Einnahmen', 'Gehalt').values).toEqual([2000, 2000, null, 4000]);
  });

  it('shows 0 for an amount that rounds to 0', () => {
    expect(row('Variabel', 'Lebensmittel').values).toEqual([0, 0, 0, 1]);
  });

  it('gives "Summe" of a category the value of the period: the number of the tab "Zeitraum"', () => {
    const miete = periodRows([book(categories, transactions)], Q1).find((item) => item.label === 'Miete')!;
    // 900,60 € + 900,60 € = 1.801,20 €: the period rounds to 1.801 €, the two cells add to 1.802 €.
    expect(miete.booked).toBe(1801);
    expect(row('Fixkosten', 'Miete').values[3]).toBe(1801);
  });

  it('adds the rounded cells of each column in a group row, and the "Summe" of its rows', () => {
    // Jänner: 901 + 81, not the rounded 981,20 €.
    expect(group('Fixkosten').sums).toEqual([982, 901, null, 1882]);
    expect(group('Variabel').sums).toEqual([0, 0, 0, 1]);
    expect(group('Einnahmen').sums).toEqual([2000, 2000, null, 4000]);
  });

  it('has the footer "Summe Ausgaben" with the expense categories only', () => {
    expect(config().footer).toEqual({ name: 'Summe Ausgaben', sums: [982, 901, 0, 1883] });
  });

  it('gives the footer no value in a column in which each expense cell is empty', () => {
    const rows = periodRows([book(categories, transactions.filter((item) => !item.account.endsWith('Lebensmittel')))], Q1);
    expect(monthTable(rows, Q1, BOOKED_VIEW)!.footer?.sums).toEqual([982, 901, null, 1882]);
  });

  it('has no footer without an expense category', () => {
    const rows = periodRows([book(categories, transactions)], Q1).filter((item) => item.kind === 'income');
    const income = monthTable(rows, Q1, BOOKED_VIEW)!;
    expect(income.footer).toBeUndefined();
    expect(income.groups.map((item) => item.name)).toEqual(['Einnahmen']);
  });

  it('keeps "Summe" of a group with a value when each month cell is empty', () => {
    const rows = periodRows([book([category('Miete', 'Fixkosten', 'expense', [900, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])], [])], Q1);
    // The category has a budget and no booked amount: the row shows, with empty month cells.
    const table = monthTable(rows, Q1, BOOKED_VIEW)!;
    expect(table.groups[0].rows[0].values).toEqual([null, null, null, 0]);
    expect(table.groups[0].sums).toEqual([null, null, null, 0]);
    expect(table.footer?.sums).toEqual([null, null, null, 0]);
  });
});

describe('monthTable: the view "Forecast" (D17)', () => {
  const plan: ForecastPlan = {
    first_month: '2026-03',
    goal_month: '2026-04',
    amounts: { 'Expenses:Miete': { '2026-03': '950.00', '2026-04': '950.00' } },
  };
  const data = [book([category('Miete', 'Fixkosten')], [booking('2026-01-03', 'Miete', 900), booking('2026-02-03', 'Miete', 910)], 2026, '2026-02-10')];
  const period = { from: '2026-01', to: '2026-04' };
  const rows = forecastRows(data, plan, period, '2026-02');

  it('shows the booked amount of a past month and the expected amount of a later month', () => {
    const config = monthTable(rows, period, FORECAST_VIEW)!;
    expect(config.title).toBe('Forecast nach Kategorie und Monat, Jänner–April 2026');
    expect(config.groups[0].rows[0].values).toEqual([900, 910, 950, 950, 3710]);
  });

  it('gives "Summe" the forecast of the period: the number of the tab "Zeitraum"', () => {
    expect(rows[0].forecast).toBe(3710);
    expect(rows[0].booked).toBe(1810);
    expect(monthTable(rows, period, FORECAST_VIEW)!.footer).toEqual({ name: 'Summe Ausgaben', sums: [900, 910, 950, 950, 3710] });
  });
});
