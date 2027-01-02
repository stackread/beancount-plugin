// Tests of the month table of the pages "Budget > Übersicht" and "Budget > Forecast" (spec #454:
// D4, D5, D14 to D17): the title of a month column and the configuration of the table. Ticket #729:
// the 3 views of each page (D6, D17), their cells and sums (D14, D15) and the text line (D21).
import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { Book, Category, Transaction } from '../report/types';
import { forecastBudgetMonths, forecastRows, type ForecastPlan } from './forecast';
import { budgetMonths, periodRows } from './model';
import {
  BOOKED_VIEW,
  FORECAST_VIEW,
  forecastMonthViews,
  monthColumnTitle,
  monthTable,
  overviewMonthViews,
  MONTH_VIEW_LEGEND,
  wholeEuros,
} from './overview';
import { MONTH_VIEWS } from './search';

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

describe('the views of the month table of "Übersicht" (D6, D14, D15, D21)', () => {
  const budget = (...first: number[]): number[] => [...first, ...Array<number>(12 - first.length).fill(0)];
  // Jänner and Februar have budget entries. März has none: it is no budget month.
  const categories = [
    category('Gehalt', 'Einnahmen', 'income', budget(2000, 2000)),
    category('Miete', 'Fixkosten', 'expense', budget(900, 900)),
    category('Strom', 'Fixkosten', 'expense', budget(80)),
    category('Lebensmittel', 'Variabel'),
  ];
  const transactions = [
    booking('2026-01-28', 'Gehalt', 2000, true),
    booking('2026-02-28', 'Gehalt', 1900, true),
    booking('2026-01-03', 'Miete', 1020),
    booking('2026-02-03', 'Miete', 820),
    booking('2026-03-03', 'Miete', 900),
    booking('2026-02-05', 'Lebensmittel', 50),
    booking('2026-03-05', 'Lebensmittel', 30),
  ];
  const books = [book(categories, transactions)];
  const views = overviewMonthViews(budgetMonths(books, Q1));
  const config = (values: (typeof MONTH_VIEWS)[number]) => monthTable(periodRows(books, Q1), Q1, views[values])!;
  const row = (values: (typeof MONTH_VIEWS)[number], name: string) =>
    config(values)
      .groups.flatMap((group) => group.rows)
      .find((item) => item.name === name)!;
  const group = (values: (typeof MONTH_VIEWS)[number], name: string) => config(values).groups.find((item) => item.name === name)!;

  it('has the legend "Werte der Tabelle" and 3 views in the order "Gebucht", "Budget", "Unterschied zum Budget"', () => {
    expect(MONTH_VIEW_LEGEND).toBe('Werte der Tabelle');
    expect(MONTH_VIEWS.map((id) => views[id].label)).toEqual(['Gebucht', 'Budget', 'Unterschied zum Budget']);
    expect(views.standard).toBe(BOOKED_VIEW);
  });

  it('names the view and the period in the caption', () => {
    expect(MONTH_VIEWS.map((id) => config(id).title)).toEqual([
      'Gebuchte Beträge nach Kategorie und Monat, Jänner–März 2026',
      'Budget nach Kategorie und Monat, Jänner–März 2026',
      'Unterschied zum Budget nach Kategorie und Monat, Jänner–März 2026',
    ]);
  });

  it('shows in "Budget" the budget of each month, no value for the budget 0, and the budget of the period', () => {
    expect(row('budget', 'Miete').values).toEqual([900, 900, null, 1800]);
    expect(row('budget', 'Strom').values).toEqual([80, null, null, 80]);
    expect(row('budget', 'Gehalt').values).toEqual([2000, 2000, null, 4000]);
    expect(row('budget', 'Lebensmittel').values).toEqual([null, null, null, 0]);
    expect(group('budget', 'Fixkosten').sums).toEqual([980, 900, null, 1880]);
    expect(config('budget').footer?.sums).toEqual([980, 900, null, 1880]);
    expect(config('budget').columns.every((column) => column.format === 'amount')).toBe(true);
  });

  it('shows in "Unterschied zum Budget" booked minus budget with a sign, for income and for expenses', () => {
    expect(config('unterschied').columns.every((column) => column.format === 'signed')).toBe(true);
    // An expense category over its budget in Jänner: "+". Under its budget in Februar: "−".
    expect(row('unterschied', 'Miete').values.slice(0, 2)).toEqual([120, -80]);
    // Income: 2.000 − 2.000 is "±0 €", 1.900 − 2.000 is "−100 €".
    expect(row('unterschied', 'Gehalt').values.slice(0, 2)).toEqual([0, -100]);
  });

  it('shows no difference in a month that is no budget month, and in a budget month with both amounts 0 (D14)', () => {
    // März is no budget month: empty, also with a booked amount.
    expect(row('unterschied', 'Miete').values[2]).toBeNull();
    expect(row('unterschied', 'Lebensmittel').values[2]).toBeNull();
    // Februar is a budget month: "Strom" has no budget and no booking in it.
    expect(row('unterschied', 'Strom').values.slice(0, 3)).toEqual([-80, null, null]);
    // A budget month with one amount that is not 0 shows the difference.
    expect(row('unterschied', 'Lebensmittel').values.slice(0, 2)).toEqual([null, 50]);
  });

  it('gives "Summe" of the difference the booked amount of the budget months minus the budget (D15)', () => {
    // Miete: 1.020 + 820 − 1.800. The 900 € of März do not count. "Übrig" is 1.800 − 2.740 = −940.
    expect(row('unterschied', 'Miete').values[3]).toBe(40);
    expect(row('unterschied', 'Gehalt').values[3]).toBe(-100);
    expect(row('unterschied', 'Strom').values[3]).toBe(-80);
    expect(row('unterschied', 'Lebensmittel').values[3]).toBe(50);
    expect(periodRows(books, Q1).find((item) => item.label === 'Miete')!.rest).toBe(-940);
  });

  it('is "Summe" of the first view minus "Summe" of "Budget" when each month is a budget month', () => {
    const period = { from: '2026-01', to: '2026-02' };
    const all = overviewMonthViews(budgetMonths(books, period));
    const sums = (values: (typeof MONTH_VIEWS)[number]) =>
      monthTable(periodRows(books, period), period, all[values])!.groups.flatMap((item) => item.rows.map((category) => category.values[2]!));
    expect(sums('unterschied')).toEqual(sums('standard').map((booked, index) => booked - sums('budget')[index]));
    expect(sums('unterschied')).toEqual([-100, 40, -80, 50]);
  });

  it('adds the cells of a column in a group row and in the footer, and gives no value to a column without a value', () => {
    expect(group('unterschied', 'Fixkosten').sums).toEqual([40, -80, null, -40]);
    expect(group('unterschied', 'Einnahmen').sums).toEqual([0, -100, null, -100]);
    expect(config('unterschied').footer).toEqual({ name: 'Summe Ausgaben', sums: [40, -30, null, 10] });
  });

  it('shows 0 for a difference that is not 0 and rounds to 0, and for equal amounts', () => {
    const data = [book([category('Miete', 'Fixkosten', 'expense', budget(900, 900))], [booking('2026-01-03', 'Miete', 900.4), booking('2026-02-03', 'Miete', 900)])];
    const table = monthTable(periodRows(data, Q1), Q1, overviewMonthViews(budgetMonths(data, Q1)).unterschied)!;
    expect(table.groups[0].rows[0].values).toEqual([0, 0, null, 0]);
    expect(table.groups[0].rows[0].values.some((value) => Object.is(value, -0))).toBe(false);
  });

  it('shows the rounded first value minus the rounded budget, so that the 3 views of a month agree', () => {
    // 100,50 € booked and 50,40 € budget: "101 €", "50 €" and "+51 €". The raw difference 50,10 rounds to 50.
    const data = [book([category('Miete', 'Fixkosten', 'expense', budget(50.4))], [booking('2026-01-03', 'Miete', 100.5)])];
    const all = overviewMonthViews(budgetMonths(data, Q1));
    const cell = (id: (typeof MONTH_VIEWS)[number]) => monthTable(periodRows(data, Q1), Q1, all[id])!.groups[0].rows[0].values[0];
    expect([cell('standard'), cell('budget'), cell('unterschied')]).toEqual([101, 50, 51]);
  });

  it('has the text line of the direction only in the view "Unterschied zum Budget" (D21)', () => {
    expect(views.unterschied.note).toBe('Unterschied zum Budget: gebucht minus Budget. Ein Wert mit „+“ liegt über dem Budget.');
    expect(views.standard.note).toBeUndefined();
    expect(views.budget.note).toBeUndefined();
  });
});

describe('the views of the month table of "Forecast" (D17, D21)', () => {
  // The plan covers März and April. The running month is März: 1.000 € are booked, above the plan.
  const plan: ForecastPlan = {
    first_month: '2026-03',
    goal_month: '2026-04',
    amounts: { 'Expenses:Miete': { '2026-03': '950.00', '2026-04': '950.00' } },
  };
  const data = [
    book(
      [category('Miete', 'Fixkosten')],
      [booking('2026-01-03', 'Miete', 900), booking('2026-02-03', 'Miete', 910), booking('2026-03-03', 'Miete', 1000)],
      2026,
      '2026-03-10',
    ),
  ];
  const period = { from: '2026-01', to: '2026-04' };
  const rows = forecastRows(data, plan, period, '2026-03');
  const views = forecastMonthViews(forecastBudgetMonths(data, plan, period));
  const values = (id: (typeof MONTH_VIEWS)[number]) => monthTable(rows, period, views[id])!.groups[0].rows[0].values;

  it('has 3 views in the order "Forecast", "Budget", "Unterschied zum Budget"', () => {
    expect(MONTH_VIEWS.map((id) => views[id].label)).toEqual(['Forecast', 'Budget', 'Unterschied zum Budget']);
    expect(views.standard).toBe(FORECAST_VIEW);
    expect(MONTH_VIEWS.map((id) => monthTable(rows, period, views[id])!.title)).toEqual([
      'Forecast nach Kategorie und Monat, Jänner–April 2026',
      'Budget nach Kategorie und Monat, Jänner–April 2026',
      'Unterschied zum Budget nach Kategorie und Monat, Jänner–April 2026',
    ]);
  });

  it('shows the forecast, the budget of the plan, and forecast minus budget in the months of the plan', () => {
    expect(values('standard')).toEqual([900, 910, 1000, 950, 3760]);
    expect(values('budget')).toEqual([null, null, 950, 950, 1900]);
    // Jänner and Februar are no budget months. "Summe": 1.000 + 950 − 1.900.
    expect(values('unterschied')).toEqual([null, null, 50, 0, 50]);
    expect(monthTable(rows, period, views.unterschied)!.footer?.sums).toEqual([null, null, 50, 0, 50]);
  });

  it('has the text line of the direction with "Forecast minus Budget"', () => {
    expect(views.unterschied.note).toBe('Unterschied zum Budget: Forecast minus Budget. Ein Wert mit „+“ liegt über dem Budget.');
    expect(views.standard.note).toBeUndefined();
    expect(views.budget.note).toBeUndefined();
  });
});
