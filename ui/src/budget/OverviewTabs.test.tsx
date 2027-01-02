// Tests of the tabs "Monate" and "Zeitraum" of the pages "Budget > Übersicht" and "Budget >
// Forecast" (ticket #728 of spec #454: D2 to D5, D8 to D19, D22).
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ActivePlan } from '../data/DataSource';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import type { Book, ReportData } from '../report/types';
import { stubChartSize } from '../test/chartSize';
import { follows } from '../test/domOrder';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { monthsOf } from './model';
import { ForecastView, OverviewView } from './OverviewPage';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const euro = (text: string) => `${text}${NBSP}€`;
/** "1.234 €" as a number. */
const amount = (text: string): number => Number(text.replace(`${NBSP}€`, '').replace(/\./g, ''));

const MONTHS = 'Gebuchte Beträge nach Kategorie und Monat, Jänner–Dezember 2026';
const INCOME = 'Einnahmen nach Kategorie, Jänner–Dezember 2026';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026';
const CHART = 'Gebucht in € je Monat nach Gruppe, Jänner–Dezember 2026';
const ZEITRAUM = '?tab=zeitraum';

const tabList = (name = 'Tabellen der Übersicht') => screen.getByRole('tablist', { name });
const tab = (name: string) => screen.getByRole('tab', { name });
const table = (name: string) => screen.getByRole('table', { name });
const headers = (name: string) =>
  within(table(name))
    .getAllByRole('columnheader')
    .map((header) => header.textContent);
const rowNames = (name: string) =>
  within(table(name))
    .getAllByRole('rowheader')
    .map((cell) => cell.textContent?.trim());
const cellsOf = (row: string | RegExp, tableName = MONTHS) =>
  within(within(table(tableName)).getByRole('rowheader', { name: row }).closest('tr')!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
const searchBox = () => screen.getByRole('combobox', { name: 'Kategorien durchsuchen' }) as HTMLInputElement;
const countLine = () => document.querySelector('[data-test-subj="overviewCount"]');
const budgetNote = () => document.querySelector('[data-test-subj="overviewBudgetMonths"]');
const legendLabels = () =>
  within(screen.getByRole('list', { name: 'Legende' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
/** The query of the hash of a link, as the app gives it to the page after a click. */
const queryOf = (link: HTMLElement) => (link.getAttribute('href') ?? '').replace(/^#[^?]*/, '');

describe('OverviewView: the tabs "Monate" and "Zeitraum" (D2, D3, D18)', () => {
  it('shows exactly 2 tabs with the name "Tabellen der Übersicht", and each tab is a link', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(screen.getAllByRole('tablist')).toHaveLength(1);
    const tabs = within(tabList()).getAllByRole('tab');
    expect(tabs.map((item) => item.textContent)).toEqual(['Monate', 'Zeitraum']);
    expect(tabs.map((item) => item.tagName)).toEqual(['A', 'A']);
    expect(tabs.map((item) => item.getAttribute('href'))).toEqual(['#budget/uebersicht', '#budget/uebersicht?tab=zeitraum']);
    // PG-20: a tab is a label, not a heading.
    expect(tabList().querySelector('h1, h2, h3, h4, h5, h6')).toBeNull();
  });

  it('selects "Monate" without a parameter and shows the month table, not the two tables', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Zeitraum')).toHaveAttribute('aria-selected', 'false');
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(table(MONTHS)).toBeInTheDocument();
  });

  it('selects "Zeitraum" for "tab=zeitraum" and shows the two tables of the period', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    expect(tab('Zeitraum')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'false');
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Budget', 'Eingenommen', 'Unterschied zum Budget']);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Budget', 'Ausgegeben', 'Übrig', 'Status']);
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
  });

  it.each(['?tab=details', '?tab=monate', '?tab=', '?tab=ZEITRAUM'])('counts the value "%s" as the tab "Monate"', (subPath) => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={subPath} />);
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'true');
    expect(table(MONTHS)).toBeInTheDocument();
  });

  it('shows the tabs in one panel below the chart, with the toolbar, the count line and the table (D3, D8)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    const chart = screen.getByRole('heading', { name: CHART, level: 2 });
    const panel = tabList().closest('.euiPanel')!;
    expect(panel).not.toBeNull();
    // The chart has its own panel, above the panel of the tabs.
    expect(panel.contains(chart)).toBe(false);
    expect(follows(chart, tabList())).toBe(true);
    // In the panel: the tabs, then the toolbar, then the count line, then the table.
    for (const part of [searchBox(), countLine()!, table(MONTHS)]) expect(panel.contains(part)).toBe(true);
    expect(follows(tabList(), searchBox())).toBe(true);
    expect(follows(searchBox(), screen.getByRole('button', { name: /^Gruppe \d/ }))).toBe(true);
    expect(follows(screen.getByRole('button', { name: /^Gruppe \d/ }), countLine()!)).toBe(true);
    expect(follows(countLine()!, table(MONTHS))).toBe(true);
  });

  it('has the same order on the tab "Zeitraum"', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    const panel = tabList().closest('.euiPanel')!;
    for (const part of [searchBox(), countLine()!, table(INCOME), table(EXPENSES)]) expect(panel.contains(part)).toBe(true);
    expect(follows(screen.getByRole('heading', { name: CHART, level: 2 }), tabList())).toBe(true);
    expect(follows(tabList(), searchBox())).toBe(true);
    expect(follows(searchBox(), countLine()!)).toBe(true);
    expect(follows(countLine()!, table(INCOME))).toBe(true);
  });

  it('has no control between the count line and the table (D12, TB-2)', () => {
    for (const subPath of [undefined, ZEITRAUM]) {
      const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={subPath} />);
      const first = screen.getAllByRole('table')[0];
      const between = [...document.querySelectorAll('button, a, input, select')].filter(
        (control) => follows(countLine()!, control) && follows(control, first) && !first.contains(control),
      );
      expect(between).toEqual([]);
      unmount();
    }
  });

  it('has these buttons on each tab: the period, the filters and the group buttons; on "Monate" also the views, on "Zeitraum" the help icons', () => {
    const buttons = () => screen.getAllByRole('button').map((button) => button.textContent || button.getAttribute('aria-label'));
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(buttons()).toEqual([
      'Jänner–Dezember 2026',
      'Über Budget (3)',
      'Ohne Budget',
      'Gruppe4',
      // Ticket #729: the button group "Werte der Tabelle", only on the tab "Monate".
      'Gebucht',
      'Budget',
      'Unterschied zum Budget',
      'Gruppe Einnahmen einklappen',
      'Gruppe Fixkosten einklappen',
      'Gruppe Variabel einklappen',
      'Gruppe Sparen und Kredit einklappen',
    ]);
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    expect(buttons()).toEqual([
      'Jänner–Dezember 2026',
      'Über Budget (3)',
      'Ohne Budget',
      'Gruppe4',
      'Erklärung zu Budget',
      'Erklärung zu Eingenommen',
      'Erklärung zu Unterschied zum Budget',
      'Gruppe Einnahmen einklappen',
      'Erklärung zu Budget',
      'Erklärung zu Ausgegeben',
      'Erklärung zu Übrig',
      'Gruppe Fixkosten einklappen',
      'Gruppe Variabel einklappen',
      'Gruppe Sparen und Kredit einklappen',
    ]);
  });

  it('reaches the tabs with the Tab key after the period control, before the search field (PG-12)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    await user.tab();
    expect(screen.getByRole('button', { name: /^Zeitraum auswählen, / })).toHaveFocus();
    // The tabs of EUI are one stop of the Tab key: the selected tab. The arrow keys reach the others.
    await user.tab();
    expect(tab('Monate')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tab('Zeitraum')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(tab('Monate')).toHaveFocus();
    await user.tab();
    expect(searchBox()).toHaveFocus();
  });
});

describe('OverviewView: the month table (D4, D5, D14 to D16)', () => {
  it('has the column "Kategorie", one column for each month and the column "Summe"', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(headers(MONTHS)).toEqual([
      'Kategorie',
      'Jän.',
      'Feb.',
      'März',
      'Apr.',
      'Mai',
      'Juni',
      'Juli',
      'Aug.',
      'Sep.',
      'Okt.',
      'Nov.',
      'Dez.',
      'Summe',
    ]);
  });

  it('writes the year into each month title of a period across two years (D16)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?von=2025-11&bis=2026-02" />);
    expect(headers('Gebuchte Beträge nach Kategorie und Monat, November 2025–Februar 2026')).toEqual([
      'Kategorie',
      `Nov.${NBSP}25`,
      `Dez.${NBSP}25`,
      `Jän.${NBSP}26`,
      `Feb.${NBSP}26`,
      'Summe',
    ]);
  });

  it('shows the groups in their order in one table, "Einnahmen" first, and the footer "Summe Ausgaben"', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    const names = rowNames(MONTHS);
    expect(names.filter((name) => /\(\d+\)$/.test(name ?? ''))).toEqual([
      'Einnahmen (4)',
      'Fixkosten (5)',
      'Variabel (7)',
      'Sparen und Kredit (2)',
    ]);
    expect(names.slice(0, 5)).toEqual(['Einnahmen (4)', 'Gehalt Vollzeit', 'Gehalt Teilzeit', 'Sonderzahlungen', 'Familienbeihilfe']);
    expect(names.at(-1)).toBe('Summe Ausgaben');
    expect(within(table(MONTHS)).getByRole('rowheader', { name: 'Summe Ausgaben' }).closest('tfoot')).not.toBeNull();
    expect(names).toHaveLength(4 + 18 + 1);
  });

  it('shows the booked amount of a category in each month, in whole euros, and its sum', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    // The rent of the demo household: 1.150 € on day 3 of each month.
    expect(cellsOf('Miete')).toEqual([...Array<string>(12).fill(euro('1.150')), euro('13.800')]);
    // Energy: 165 € on day 20, and a second payment of 280 € in Februar. The book ends on 7. Dezember.
    expect(cellsOf('Energie')).toEqual([
      euro('165'),
      euro('445'),
      ...Array<string>(9).fill(euro('165')),
      '',
      euro('2.095'),
    ]);
  });

  it('shows an empty cell for a month without an amount: no dash, no dot and no "0 €" (D14, PG-23)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    // The insurance is paid only in März, the special payments in Juni and November.
    expect(cellsOf('Versicherung')).toEqual(['', '', euro('840'), '', '', '', '', '', '', '', '', '', euro('840')]);
    expect(cellsOf('Sonderzahlungen')).toEqual(['', '', '', '', '', euro('2.600'), '', '', '', '', euro('2.600'), '', euro('5.200')]);
  });

  it('shows in a group row the sum of each column, and in the footer the sums of the expense groups (D15)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    // Jänner of "Fixkosten": 1.150 + 165 + 62 + 210. März has the insurance of 840 €.
    expect(cellsOf(/^Fixkosten/).slice(0, 3)).toEqual([euro('1.587'), euro('1.867'), euro('2.427')]);
    // November: 2.840 + 1.450 + 2.600 + 220. Dezember is booked up to day 7: 1.450 + 220.
    // "Summe": 11 × 2.840 + 12 × 1.450 + 2 × 2.600 + 12 × 220.
    expect(cellsOf(/^Einnahmen/).slice(10)).toEqual([euro('7.110'), euro('1.670'), euro('56.480')]);
    const footer = cellsOf('Summe Ausgaben').map(amount);
    const groups = [/^Fixkosten/, /^Variabel/, /^Sparen und Kredit/].map((name) => cellsOf(name).map(amount));
    expect(footer).toEqual(footer.map((_, index) => groups.reduce((total, group) => total + group[index], 0)));
    // Each group sum adds the cells of its categories that the user sees.
    const rows = within(table(MONTHS)).getAllByRole('row');
    const start = rows.findIndex((row) => within(row).queryByRole('rowheader', { name: /^Variabel/ }));
    const added = Array<number>(13).fill(0);
    for (const row of rows.slice(start + 1, start + 8)) {
      within(row)
        .getAllByRole('cell')
        .forEach((cell, index) => (added[index] += amount(cell.textContent ?? '')));
    }
    expect(cellsOf(/^Variabel/).map(amount)).toEqual(added);
  });

  it('shows no status column, no warning badge and no help icon (D5)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(within(table(MONTHS)).queryByRole('columnheader', { name: 'Status' })).toBeNull();
    expect(table(MONTHS)).not.toHaveTextContent(/über Budget/i);
    expect(table(MONTHS).querySelector('.euiBadge')).toBeNull();
    expect(screen.queryByLabelText(/^Erklärung zu /)).toBeNull();
  });

  it('gives "Summe" of each category the number of the tab "Zeitraum" (D15, V-11)', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    const names = rowNames(MONTHS).filter((name) => name && !/\(\d+\)$/.test(name) && name !== 'Summe Ausgaben') as string[];
    const sums = new Map(names.map((name) => [name, cellsOf(name).at(-1)]));
    const footer = cellsOf('Summe Ausgaben').at(-1);
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    expect(names).toHaveLength(18);
    for (const name of names) {
      const isIncome = within(table(INCOME)).queryByRole('rowheader', { name }) !== null;
      // The column after "Budget": "Eingenommen" or "Ausgegeben".
      expect(cellsOf(name, isIncome ? INCOME : EXPENSES)[1], name).toBe(sums.get(name));
    }
    expect(cellsOf('Summe Ausgaben', EXPENSES)[1]).toBe(footer);
  });

  it('shows "0 €" for an amount that rounds to 0, and adds the rounded cells (D14, D15)', () => {
    const book: Book = {
      ...demoHousehold(),
      today: '2026-03-31',
      categories: [
        { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(0) },
        { account: 'Expenses:Porto', label: 'Porto', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(0) },
      ],
      transactions: [
        { date: '2026-01-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900.6 },
        { date: '2026-02-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900.6 },
        { date: '2026-01-10', account: 'Expenses:Porto', payee: 'Post', amount: 0.4 },
        { date: '2026-02-10', account: 'Expenses:Porto', payee: 'Post', amount: 80.6 },
      ],
    };
    renderWithEui(<OverviewView data={{ books: [book], isDemo: false }} today="2026-03-31" />);
    const name = 'Gebuchte Beträge nach Kategorie und Monat, Jänner–März 2026';
    expect(cellsOf('Miete', name)).toEqual([euro('901'), euro('901'), '', euro('1.801')]);
    expect(cellsOf('Porto', name)).toEqual([euro('0'), euro('81'), '', euro('81')]);
    // Februar: 901 + 81. März: each cell is empty, so the group cell and the footer cell are empty.
    expect(cellsOf(/^Fixkosten/, name)).toEqual([euro('901'), euro('982'), '', euro('1.882')]);
    expect(cellsOf('Summe Ausgaben', name)).toEqual([euro('901'), euro('982'), '', euro('1.882')]);
  });

  it('shows the booked amounts also for a period without a budget (D7)', () => {
    const data: ReportData = {
      books: [{ ...demoHousehold(), categories: demoHousehold().categories.map((item) => ({ ...item, budget: item.budget.map(() => 0) })) }],
      isDemo: false,
    };
    renderWithEui(<OverviewView data={data} today="2026-12-07" />);
    expect(cellsOf('Miete')).toEqual([...Array<string>(12).fill(euro('1.150')), euro('13.800')]);
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'true');
  });

  it('has no footer for a result without an expense category', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?q=gruppe%3Aeinnahmen" />);
    expect(rowNames(MONTHS)).toEqual(['Einnahmen (4)', 'Gehalt Vollzeit', 'Gehalt Teilzeit', 'Sonderzahlungen', 'Familienbeihilfe']);
    expect(table(MONTHS).querySelector('tfoot')).toBeNull();
  });

  it('keeps the first column visible on horizontal scroll, in each row (PG-13)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    // The column title, 4 group rows, 18 categories and the footer.
    expect(table(MONTHS).querySelectorAll('[data-sticky="start"]')).toHaveLength(24);
    for (const header of within(table(MONTHS)).getAllByRole('rowheader')) expect(header).toHaveAttribute('data-sticky', 'start');
  });
});

describe('OverviewView: the text line of the budget months (D13)', () => {
  const book: Book = {
    ...demoHousehold(),
    today: '2026-03-10',
    categories: [
      { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: [0, 900, 900, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    ],
    transactions: [{ date: '2026-02-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900 }],
  };
  const data: ReportData = { books: [book], isDemo: false };

  it('shows only on the tab "Zeitraum"', () => {
    const { unmount } = renderWithEui(<OverviewView data={data} today="2026-03-10" subPath={ZEITRAUM} />);
    expect(budgetNote()).toHaveTextContent('Budget und Status zählen nur die Monate mit Budget: Februar–März 2026.');
    unmount();
    renderWithEui(<OverviewView data={data} today="2026-03-10" />);
    expect(budgetNote()).toBeNull();
    expect(screen.queryByText(/Budget und Status zählen/)).toBeNull();
    expect(countLine()).toHaveTextContent(/^1 Kategorie$/);
  });
});

describe('OverviewView: one search for the chart and both tabs (D8, D10, D18, D22)', () => {
  it('shows the rows of the search on both tabs, and the chart of the result', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?q=gruppe%3Avariabel" />);
    expect(countLine()).toHaveTextContent(/^7 von 18 Kategorien$/);
    expect(rowNames(MONTHS)).toEqual(['Variabel (7)', 'Lebensmittel', 'Auto', 'Urlaub', 'Freizeit', 'Kleidung', 'Geschenke', 'Gesundheit', 'Summe Ausgaben']);
    expect(legendLabels()).toHaveLength(5);
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?q=gruppe%3Avariabel&tab=zeitraum" />);
    expect(countLine()).toHaveTextContent(/^7 von 18 Kategorien$/);
    expect(rowNames(EXPENSES)).toEqual(['Variabel (7)', 'Lebensmittel', 'Auto', 'Urlaub', 'Freizeit', 'Kleidung', 'Geschenke', 'Gesundheit', 'Summe Ausgaben']);
    expect(screen.queryByRole('table', { name: INCOME })).toBeNull();
    expect(legendLabels()).toHaveLength(5);
  });

  it('changes the chart and the month table after a typed search, without a reload', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={onReplace} onNavigate={onNavigate} />);
    expect(legendLabels()).toEqual(['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit']);
    await user.click(searchBox());
    await user.paste('gruppe:"sparen und kredit"');
    expect(rowNames(MONTHS)).toEqual(['Sparen und Kredit (2)', 'Sparen', 'Kreditrate', 'Summe Ausgaben']);
    expect(countLine()).toHaveTextContent(/^2 von 18 Kategorien/);
    expect(screen.getByRole('heading', { name: /^Ausgegeben in € je Monat nach Kategorie/, level: 2 })).toBeInTheDocument();
    expect(legendLabels()).toEqual(['Sparen', 'Kreditrate']);
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?q=gruppe%3A%22sparen+und+kredit%22');
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('writes the current search into the link of each tab, also after a search without a reload', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?von=2026-01&bis=2026-06" onReplace={vi.fn()} />);
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&tab=zeitraum');
    await user.click(searchBox());
    await user.paste('miete');
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&q=miete&tab=zeitraum');
    expect(tab('Monate')).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&q=miete');
    // The search is emptied again: the link has no search text.
    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&tab=zeitraum');
  });

  it('keeps the search text, the period and the collapsed groups on a change of the tab (D10)', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const { rerender } = renderWithEui(
      <OverviewView data={demo()} today="2026-12-07" subPath="?von=2026-01&bis=2026-06" onReplace={onReplace} />,
    );
    await user.click(searchBox());
    await user.paste('gruppe:fixkosten');
    await user.click(screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?von=2026-01&bis=2026-06&q=gruppe%3Afixkosten&zu=Fixkosten');
    // A click on the tab "Zeitraum": the app gives the page the query of the link.
    const link = tab('Zeitraum');
    expect(link).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&q=gruppe%3Afixkosten&zu=Fixkosten&tab=zeitraum');
    rerender(withEui(<OverviewView data={demo()} today="2026-12-07" subPath={queryOf(link)} onReplace={onReplace} />));
    expect(tab('Zeitraum')).toHaveAttribute('aria-selected', 'true');
    expect(searchBox()).toHaveValue('gruppe:fixkosten');
    expect(screen.getByRole('button', { name: /^Zeitraum auswählen, / })).toHaveTextContent('Jänner–Juni 2026');
    expect(rowNames('Ausgaben nach Gruppe und Kategorie, Jänner–Juni 2026')).toEqual(['Fixkosten (5)', 'Summe Ausgaben']);
    // And back: the link of "Monate" has no parameter "tab".
    const back = tab('Monate');
    expect(back).toHaveAttribute('href', '#budget/uebersicht?von=2026-01&bis=2026-06&q=gruppe%3Afixkosten&zu=Fixkosten');
    rerender(withEui(<OverviewView data={demo()} today="2026-12-07" subPath={queryOf(back)} onReplace={onReplace} />));
    expect(searchBox()).toHaveValue('gruppe:fixkosten');
    expect(rowNames('Gebuchte Beträge nach Kategorie und Monat, Jänner–Juni 2026')).toEqual(['Fixkosten (5)', 'Summe Ausgaben']);
  });

  it('keeps the tab in the hash after a search, a group and a new period on the tab "Zeitraum" (D18)', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(searchBox());
    await user.paste('miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?tab=zeitraum&q=miete');
    await user.click(screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?tab=zeitraum&q=miete&zu=Fixkosten');
    expect(tab('Zeitraum')).toHaveAttribute('aria-selected', 'true');
    await user.click(screen.getByRole('button', { name: /^Zeitraum auswählen, / }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?tab=zeitraum&q=miete&zu=Fixkosten&von=2026-11&bis=2026-11');
  });

  it('uses the search fields of today on the tab "Monate", also of a column that only "Zeitraum" shows (D22)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?q=status%3A%22%C3%BCber+budget%22" />);
    expect(rowNames(MONTHS)).toEqual(['Fixkosten (1)', 'Energie', 'Variabel (2)', 'Urlaub', 'Freizeit', 'Summe Ausgaben']);
    expect(screen.getByRole('button', { name: /^Über Budget/ })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('OverviewView: a collapsed group on both tabs (D5)', () => {
  it('collapses a group of the month table, and the group is collapsed on the tab "Zeitraum"', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const { rerender } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={onReplace} />);
    expect(within(table(MONTHS)).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(table(MONTHS)).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    // The group row keeps its sums, and the count line does not change.
    expect(cellsOf(/^Fixkosten/)[0]).toBe(euro('1.587'));
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?zu=Fixkosten');
    const link = tab('Zeitraum');
    expect(link).toHaveAttribute('href', '#budget/uebersicht?zu=Fixkosten&tab=zeitraum');
    rerender(withEui(<OverviewView data={demo()} today="2026-12-07" subPath={queryOf(link)} onReplace={onReplace} />));
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(table(EXPENSES)).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    expect(within(table(EXPENSES)).getByRole('rowheader', { name: 'Lebensmittel' })).toBeInTheDocument();
  });

  it('shows the collapsed groups of the hash in the month table', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?zu=Einnahmen,Variabel" />);
    expect(rowNames(MONTHS)).toEqual([
      'Einnahmen (4)',
      'Fixkosten (5)',
      'Miete',
      'Kinderbetreuung',
      'Energie',
      'Versicherung',
      'Internet und Telefon',
      'Variabel (7)',
      'Sparen und Kredit (2)',
      'Sparen',
      'Kreditrate',
      'Summe Ausgaben',
    ]);
  });
});

describe('OverviewView: the states of the panel (D11)', () => {
  it.each([
    ['Monate', '?q=xyz'],
    ['Zeitraum', '?q=xyz&tab=zeitraum'],
  ])('keeps the tabs and the toolbar for a search without a result on the tab "%s", and shows no chart', async (selected, subPath) => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={subPath} onReplace={vi.fn()} />);
    expect(screen.queryByRole('heading', { name: /je Monat/ })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Legende' })).toBeNull();
    expect(tab(selected)).toHaveAttribute('aria-selected', 'true');
    expect(searchBox()).toHaveValue('xyz');
    const empty = screen.getByRole('heading', { name: 'Keine Kategorie gefunden', level: 2 });
    const panel = tabList().closest('.euiPanel')!;
    expect(panel.contains(empty)).toBe(true);
    expect(panel.contains(searchBox())).toBe(true);
    expect(follows(tabList(), searchBox())).toBe(true);
    expect(follows(searchBox(), empty)).toBe(true);
    expect(screen.getByText('Die Suche und die Filter lassen keine Kategorie übrig.')).toBeInTheDocument();
    // The empty state is in place of the count line and the table.
    expect(screen.queryByRole('table')).toBeNull();
    expect(countLine()).toBeNull();
    // The link of each tab keeps the search.
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/uebersicht?q=xyz&tab=zeitraum');
    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(searchBox()).toHaveValue('');
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
    expect(screen.getByRole('heading', { name: CHART, level: 2 })).toBeInTheDocument();
    expect(tab(selected)).toHaveAttribute('aria-selected', 'true');
  });

  it.each(['?von=2020-01&bis=2020-12', '?von=2020-01&bis=2020-12&tab=zeitraum'])(
    'keeps the empty state of the full page for a period without data, without tabs (%s)',
    (subPath) => {
      renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={subPath} />);
      expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
      expect(screen.queryByRole('tablist')).toBeNull();
      expect(screen.queryByRole('tab')).toBeNull();
      expect(screen.queryByRole('combobox', { name: 'Kategorien durchsuchen' })).toBeNull();
      expect(screen.queryByRole('table')).toBeNull();
    },
  );

  it('shows the month table without a chart for a period of 1 month', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?von=2026-11&bis=2026-11" />);
    expect(screen.queryByRole('heading', { name: /je Monat/ })).toBeNull();
    const name = 'Gebuchte Beträge nach Kategorie und Monat, November 2026';
    expect(headers(name)).toEqual(['Kategorie', 'Nov.', 'Summe']);
    expect(cellsOf('Miete', name)).toEqual([euro('1.150'), euro('1.150')]);
  });
});

/** An active plan from Jänner 2027 to Juni 2028 with the budget of Jänner of each demo category. */
function demoPlan(): ActivePlan {
  const months = monthsOf({ from: '2027-01', to: '2028-06' });
  return {
    name: 'Schuldenfrei in 2 Jahren',
    goal_kind: 'schulden',
    goal_text: 'Ich will bis Juni 2028 schuldenfrei sein.',
    approved: '2026-12-13',
    first_month: '2027-01',
    goal_month: '2028-06',
    reachable: true,
    currency: 'EUR',
    amounts: Object.fromEntries(
      demoHousehold().categories.map((category) => [
        category.account,
        Object.fromEntries(months.map((month) => [month, (category.budget[0] ?? 0).toFixed(2)])),
      ]),
    ),
    commit: 'abc123',
    wanted_month: '2028-06',
    payment: null,
    interest_total: null,
    debts: null,
  };
}

describe('ForecastView: the tabs and the month table (D17)', () => {
  const FORECAST_MONTHS = 'Forecast nach Kategorie und Monat, Jänner 2026–Dezember 2027';
  const FORECAST_INCOME = 'Einnahmen nach Kategorie, Jänner 2026–Dezember 2027';
  const FORECAST_EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner 2026–Dezember 2027';
  const view = (subPath?: string) => <ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={subPath} />;

  it('shows the 2 tabs with the name "Tabellen des Forecasts" as links, and selects "Monate"', () => {
    renderWithEui(view());
    const tabs = within(tabList('Tabellen des Forecasts')).getAllByRole('tab');
    expect(tabs.map((item) => item.textContent)).toEqual(['Monate', 'Zeitraum']);
    expect(tabs.map((item) => item.tagName)).toEqual(['A', 'A']);
    expect(tabs.map((item) => item.getAttribute('href'))).toEqual(['#budget/forecast', '#budget/forecast?tab=zeitraum']);
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getAllByRole('table')).toHaveLength(1);
  });

  it('shows the tabs in one panel below the chart, with the toolbar and the count line', () => {
    renderWithEui(view());
    const list = tabList('Tabellen des Forecasts');
    const panel = list.closest('.euiPanel')!;
    const chart = screen.getByRole('heading', { name: 'Gebucht und Forecast in € je Monat nach Gruppe, Jänner 2026–Dezember 2027', level: 2 });
    expect(panel.contains(chart)).toBe(false);
    expect(follows(chart, list)).toBe(true);
    expect(follows(list, searchBox())).toBe(true);
    expect(follows(searchBox(), countLine()!)).toBe(true);
    expect(follows(countLine()!, table(FORECAST_MONTHS))).toBe(true);
    expect(panel.contains(table(FORECAST_MONTHS))).toBe(true);
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
  });

  it('has one column for each month with its year, and the column "Summe"', () => {
    renderWithEui(view());
    const titles = headers(FORECAST_MONTHS);
    expect(titles).toHaveLength(26);
    expect(titles.slice(0, 3)).toEqual(['Kategorie', `Jän.${NBSP}26`, `Feb.${NBSP}26`]);
    expect(titles.slice(12)).toEqual([
      `Dez.${NBSP}26`,
      `Jän.${NBSP}27`,
      `Feb.${NBSP}27`,
      `März${NBSP}27`,
      `Apr.${NBSP}27`,
      `Mai${NBSP}27`,
      `Juni${NBSP}27`,
      `Juli${NBSP}27`,
      `Aug.${NBSP}27`,
      `Sep.${NBSP}27`,
      `Okt.${NBSP}27`,
      `Nov.${NBSP}27`,
      `Dez.${NBSP}27`,
      'Summe',
    ]);
  });

  it('shows the booked amount of a past month and the amount of the plan of a later month', () => {
    renderWithEui(view());
    const energy = cellsOf('Energie', FORECAST_MONTHS);
    // 2026: booked. Februar has the second payment. Dezember, the running month, is booked up to
    // day 7, and the plan starts in Jänner 2027: no amount.
    expect(energy.slice(0, 12)).toEqual([euro('165'), euro('445'), ...Array<string>(9).fill(euro('165')), '']);
    // 2027: the amount of the plan, 165 € in each month.
    expect(energy.slice(12, 24)).toEqual(Array<string>(12).fill(euro('165')));
    expect(energy[24]).toBe(euro('4.075'));
    // The insurance: booked in März 2026, and no amount in the plan.
    const insurance = cellsOf('Versicherung', FORECAST_MONTHS);
    expect(insurance.filter((cell) => cell !== '')).toEqual([euro('840'), euro('840')]);
    expect(insurance[2]).toBe(euro('840'));
  });

  it('shows the two tables of the period for "tab=zeitraum"', () => {
    renderWithEui(view(ZEITRAUM));
    expect(tab('Zeitraum')).toHaveAttribute('aria-selected', 'true');
    expect(headers(FORECAST_EXPENSES)).toEqual(['Kategorie', 'Budget', 'Gebucht', 'Forecast', 'Status']);
    expect(headers(FORECAST_INCOME)).toEqual(['Kategorie', 'Budget', 'Gebucht', 'Forecast']);
    expect(screen.queryByRole('table', { name: FORECAST_MONTHS })).toBeNull();
  });

  it('gives "Summe" of each category the "Forecast" of the tab "Zeitraum" (D15)', () => {
    const { unmount } = renderWithEui(view());
    const names = rowNames(FORECAST_MONTHS).filter((name) => name && !/\(\d+\)$/.test(name) && name !== 'Summe Ausgaben') as string[];
    const sums = new Map(names.map((name) => [name, cellsOf(name, FORECAST_MONTHS).at(-1)]));
    const footer = cellsOf('Summe Ausgaben', FORECAST_MONTHS).at(-1);
    unmount();
    renderWithEui(view(ZEITRAUM));
    expect(names).toHaveLength(18);
    for (const name of names) {
      const isIncome = within(table(FORECAST_INCOME)).queryByRole('rowheader', { name }) !== null;
      // The columns: "Budget", "Gebucht", "Forecast".
      expect(cellsOf(name, isIncome ? FORECAST_INCOME : FORECAST_EXPENSES)[2], name).toBe(sums.get(name));
    }
    expect(cellsOf('Summe Ausgaben', FORECAST_EXPENSES)[2]).toBe(footer);
  });

  it('keeps the tab, the search and the groups in the links and in the hash', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={ZEITRAUM} onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(searchBox());
    await user.paste('miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/forecast?tab=zeitraum&q=miete');
    expect(tab('Monate')).toHaveAttribute('href', '#budget/forecast?q=miete');
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/forecast?tab=zeitraum&q=miete');
    await user.click(screen.getByRole('button', { name: /Jänner 2026–Dezember 2027$/ }));
    await user.click(within(await screen.findByRole('dialog')).getByText('Bis Planende (Juni 2028)'));
    expect(onNavigate).toHaveBeenCalledWith('#budget/forecast?tab=zeitraum&q=miete&von=2026-01&bis=2028-06');
  });

  it('keeps the tabs and the toolbar for a search without a result, and shows no chart', () => {
    renderWithEui(view('?q=xyz'));
    expect(screen.queryByRole('heading', { name: /je Monat/ })).toBeNull();
    expect(tab('Monate')).toHaveAttribute('aria-selected', 'true');
    expect(searchBox()).toHaveValue('xyz');
    expect(screen.getByRole('heading', { name: 'Keine Kategorie gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('collapses a group on both tabs', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" onReplace={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Gruppe Variabel einklappen' }));
    expect(within(table(FORECAST_MONTHS)).queryByRole('rowheader', { name: 'Lebensmittel' })).toBeNull();
    const link = tab('Zeitraum');
    expect(link).toHaveAttribute('href', '#budget/forecast?zu=Variabel&tab=zeitraum');
    rerender(withEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={queryOf(link)} onReplace={vi.fn()} />));
    expect(within(table(FORECAST_EXPENSES)).queryByRole('rowheader', { name: 'Lebensmittel' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Gruppe Variabel ausklappen' })).toHaveAttribute('aria-expanded', 'false');
  });
});
