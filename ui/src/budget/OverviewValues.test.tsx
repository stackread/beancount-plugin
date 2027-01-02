// Tests of the button group "Werte der Tabelle" of the tab "Monate" of the pages "Budget >
// Übersicht" and "Budget > Forecast" (ticket #729 of spec #454: D3, D6, D7, D14, D15, D17, D18, D21).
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
/** The demo household without a budget entry: no month of the period is a budget month. */
const demoWithoutBudget = (): ReportData => ({
  books: [{ ...demoHousehold(), categories: demoHousehold().categories.map((item) => ({ ...item, budget: item.budget.map(() => 0) })) }],
  isDemo: false,
});
const euro = (text: string) => `${text}${NBSP}€`;
const ZERO = euro('±0');

const YEAR = 'Jänner–Dezember 2026';
const BOOKED = `Gebuchte Beträge nach Kategorie und Monat, ${YEAR}`;
const BUDGET = `Budget nach Kategorie und Monat, ${YEAR}`;
const DIFFERENCE = `Unterschied zum Budget nach Kategorie und Monat, ${YEAR}`;
const NOTE = 'Unterschied zum Budget: gebucht minus Budget. Ein Wert mit „+“ liegt über dem Budget.';
const FORECAST_NOTE = 'Unterschied zum Budget: Forecast minus Budget. Ein Wert mit „+“ liegt über dem Budget.';

const values = () => screen.getByRole('group', { name: 'Werte der Tabelle' });
const queryValues = () => screen.queryByRole('group', { name: 'Werte der Tabelle' });
const valueButton = (name: string) => within(values()).getByRole('button', { name });
const valueLabels = () =>
  within(values())
    .getAllByRole('button')
    .map((button) => button.textContent);
/** The selected views of the group: the buttons with `aria-pressed="true"`. */
const selected = () =>
  within(values())
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);
const tab = (name: string) => screen.getByRole('tab', { name });
const table = (name: string) => screen.getByRole('table', { name });
const cellsOf = (row: string | RegExp, tableName: string) =>
  within(within(table(tableName)).getByRole('rowheader', { name: row }).closest('tr')!)
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
const searchBox = () => screen.getByRole('combobox', { name: 'Kategorien durchsuchen' }) as HTMLInputElement;
const countLine = () => document.querySelector('[data-test-subj="overviewCount"]');
const queryOf = (link: HTMLElement) => (link.getAttribute('href') ?? '').replace(/^#[^?]*/, '');

describe('OverviewView: the button group "Werte der Tabelle" (D3, D6)', () => {
  it('shows the 3 views in their order on the tab "Monate", and "Gebucht" is selected', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(valueLabels()).toEqual(['Gebucht', 'Budget', 'Unterschied zum Budget']);
    expect(selected()).toEqual(['Gebucht']);
    expect(table(BOOKED)).toBeInTheDocument();
  });

  it('is in the panel of the tabs, below the toolbar and above the count line (D3, D12)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    const panel = screen.getByRole('tablist', { name: 'Tabellen der Übersicht' }).closest('.euiPanel')!;
    expect(panel.contains(values())).toBe(true);
    expect(follows(searchBox(), values())).toBe(true);
    expect(follows(screen.getByRole('button', { name: /^Gruppe \d/ }), values())).toBe(true);
    expect(follows(values(), countLine()!)).toBe(true);
    expect(follows(countLine()!, table(BOOKED))).toBe(true);
  });

  it('shows no button group on the tab "Zeitraum"', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?tab=zeitraum&werte=budget" />);
    expect(queryValues()).toBeNull();
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });

  it('shows no button group for a search without a result (D11)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?q=xyz&werte=budget" />);
    expect(screen.getByRole('heading', { name: 'Keine Kategorie gefunden', level: 2 })).toBeInTheDocument();
    expect(queryValues()).toBeNull();
  });

  it('reaches each button with the Tab key, and selects one view with the keyboard (PG-12, CR-4)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={vi.fn()} />);
    // The Tab key goes from the filters of the toolbar to the group, and through each button.
    screen.getByRole('button', { name: /^Gruppe \d/ }).focus();
    await user.tab();
    expect(valueButton('Gebucht')).toHaveFocus();
    await user.tab();
    expect(valueButton('Budget')).toHaveFocus();
    await user.keyboard('{Enter}');
    // One selected view: the state is `aria-pressed`, not only a color.
    expect(selected()).toEqual(['Budget']);
    expect(table(BUDGET)).toBeInTheDocument();
    await user.tab();
    expect(valueButton('Unterschied zum Budget')).toHaveFocus();
    await user.keyboard(' ');
    expect(selected()).toEqual(['Unterschied zum Budget']);
    expect(table(DIFFERENCE)).toBeInTheDocument();
    // The next stop is the first group button of the table.
    await user.tab();
    expect(screen.getByRole('button', { name: 'Gruppe Einnahmen einklappen' })).toHaveFocus();
  });
});

describe('OverviewView: the view "Budget" (D6, D14, D15)', () => {
  it('shows the budget of each month, and the caption names the view and the period', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={vi.fn()} />);
    await user.click(valueButton('Budget'));
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(table(BUDGET)).toBeInTheDocument();
    // The rent: 1.150 € in each month. Dezember has a budget, also after the last booked day.
    expect(cellsOf('Miete', BUDGET)).toEqual([...Array<string>(12).fill(euro('1.150')), euro('13.800')]);
    expect(cellsOf('Energie', BUDGET)).toEqual([...Array<string>(12).fill(euro('165')), euro('1.980')]);
  });

  it('shows an empty cell for a month with the budget 0 (D14, PG-23)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?werte=budget" />);
    // The insurance has a budget only in März, the holiday only in Juli.
    expect(cellsOf('Versicherung', BUDGET)).toEqual(['', '', euro('840'), '', '', '', '', '', '', '', '', '', euro('840')]);
    expect(cellsOf('Urlaub', BUDGET)).toEqual(['', '', '', '', '', '', euro('1.800'), '', '', '', '', '', euro('1.800')]);
  });

  it('gives "Summe" of each category the budget of the tab "Zeitraum" (D15, V-11)', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?werte=budget" />);
    const names = ['Gehalt Vollzeit', 'Miete', 'Energie', 'Versicherung', 'Lebensmittel', 'Urlaub', 'Geschenke', 'Sparen'];
    const sums = new Map(names.map((name) => [name, cellsOf(name, BUDGET).at(-1)]));
    const footer = cellsOf('Summe Ausgaben', BUDGET).at(-1);
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?tab=zeitraum" />);
    const income = `Einnahmen nach Kategorie, ${YEAR}`;
    const expenses = `Ausgaben nach Gruppe und Kategorie, ${YEAR}`;
    for (const name of names) {
      const isIncome = within(table(income)).queryByRole('rowheader', { name }) !== null;
      // The first column: "Budget".
      expect(cellsOf(name, isIncome ? income : expenses)[0], name).toBe(sums.get(name));
    }
    expect(cellsOf('Summe Ausgaben', expenses)[0]).toBe(footer);
  });

  it('shows no text line below the table, as the view "Gebucht"', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?werte=budget" />);
    expect(screen.queryByText(/minus Budget/)).toBeNull();
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(screen.queryByText(/minus Budget/)).toBeNull();
  });
});

describe('OverviewView: the view "Unterschied zum Budget" (D6, D14, D15, D21)', () => {
  const view = (subPath = '?werte=unterschied') => <OverviewView data={demo()} today="2026-12-07" subPath={subPath} />;

  it('shows booked minus budget with its sign: "+", "−" and "±0 €"', () => {
    renderWithEui(view());
    expect(selected()).toEqual(['Unterschied zum Budget']);
    // Energy: 165 € budget in each month. Februar has a second payment of 280 €. Dezember has no
    // booking yet: the book ends on 7. Dezember. "Summe": 2.095 − 1.980.
    expect(cellsOf('Energie', DIFFERENCE)).toEqual([ZERO, euro('+280'), ...Array<string>(9).fill(ZERO), euro('−165'), euro('+115')]);
    expect(cellsOf('Miete', DIFFERENCE)).toEqual([...Array<string>(12).fill(ZERO), ZERO]);
  });

  it('counts income in the same direction: a salary that is not booked yet is "−"', () => {
    renderWithEui(view());
    expect(cellsOf('Gehalt Vollzeit', DIFFERENCE)).toEqual([...Array<string>(11).fill(ZERO), euro('−2.840'), euro('−2.840')]);
  });

  it('gives an expense category over its budget "+" in its cells and in "Summe", never "Übrig" (D15)', () => {
    const { unmount } = renderWithEui(view());
    // The holiday of Juli: 1.800 € budget, 15 % more booked.
    const holiday = cellsOf('Urlaub', DIFFERENCE);
    expect(holiday[6]).toMatch(/^\+/);
    expect(holiday.at(-1)).toMatch(/^\+/);
    const energy = cellsOf('Energie', DIFFERENCE).at(-1);
    unmount();
    // "Übrig" of the tab "Zeitraum" has the other direction and no "+".
    renderWithEui(view('?tab=zeitraum'));
    expect(cellsOf('Energie', `Ausgaben nach Gruppe und Kategorie, ${YEAR}`)[2]).toBe(euro('−115'));
    expect(energy).toBe(euro('+115'));
  });

  it('shows an empty cell in a budget month without a budget and without a booking (D14)', () => {
    renderWithEui(view());
    // The insurance: a budget and a booking of 840 € only in März.
    expect(cellsOf('Versicherung', DIFFERENCE)).toEqual(['', '', ZERO, '', '', '', '', '', '', '', '', '', ZERO]);
  });

  it('adds the cells of a column in a group row and in the footer (D15)', () => {
    renderWithEui(view());
    const number = (text: string) => Number(text.replace(`${NBSP}€`, '').replace(/\./g, '').replace('−', '-').replace('±', ''));
    const rows = within(table(DIFFERENCE)).getAllByRole('row');
    const start = rows.findIndex((row) => within(row).queryByRole('rowheader', { name: /^Fixkosten/ }));
    const added = Array<number>(13).fill(0);
    // "Fixkosten" has 5 categories.
    for (const row of rows.slice(start + 1, start + 6)) {
      within(row)
        .getAllByRole('cell')
        .forEach((cell, index) => (added[index] += cell.textContent ? number(cell.textContent) : 0));
    }
    expect(cellsOf(/^Fixkosten/, DIFFERENCE).map(number)).toEqual(added);
    // Februar: only the second payment of the energy differs in "Fixkosten".
    expect(cellsOf(/^Fixkosten/, DIFFERENCE)[1]).toBe(euro('+280'));
    const footer = cellsOf('Summe Ausgaben', DIFFERENCE).map(number);
    const groups = [/^Fixkosten/, /^Variabel/, /^Sparen und Kredit/].map((name) => cellsOf(name, DIFFERENCE).map(number));
    expect(footer).toEqual(footer.map((_, index) => groups.reduce((total, group) => total + group[index], 0)));
  });

  it('shows the text line of the direction directly below the table (D21)', () => {
    renderWithEui(view());
    const note = screen.getByText(NOTE);
    expect(follows(table(DIFFERENCE), note)).toBe(true);
    expect(screen.getByRole('tablist').closest('.euiPanel')!.contains(note)).toBe(true);
    // D13: the text line of the budget months shows only on "Zeitraum".
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toBeNull();
  });

  describe('a period with a month that is no budget month', () => {
    // Februar and März have budget entries. Jänner has none.
    const book: Book = {
      ...demoHousehold(),
      today: '2026-03-10',
      categories: [
        { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: [0, 900, 900, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
        { account: 'Expenses:Porto', label: 'Porto', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(0) },
      ],
      transactions: [
        { date: '2026-01-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 850 },
        { date: '2026-02-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900 },
        { date: '2026-02-10', account: 'Expenses:Porto', payee: 'Post', amount: 12 },
      ],
    };
    const data: ReportData = { books: [book], isDemo: false };
    const name = 'Unterschied zum Budget nach Kategorie und Monat, Jänner–März 2026';

    it('shows an empty cell in that month, and the difference in a budget month with one amount', () => {
      renderWithEui(<OverviewView data={data} today="2026-03-10" subPath="?werte=unterschied" />);
      // Jänner: no budget month, also with a booking of 850 €. März: 0 − 900.
      // "Summe": the 900 € of Februar minus the budget of 1.800 €. The 850 € of Jänner do not count.
      expect(cellsOf('Miete', name)).toEqual(['', ZERO, euro('−900'), euro('−900')]);
      // A category without a budget: the booking of a budget month is a difference with "+".
      expect(cellsOf('Porto', name)).toEqual(['', euro('+12'), '', euro('+12')]);
    });

    it('shows an empty group cell and an empty footer cell in a column without a value', () => {
      renderWithEui(<OverviewView data={data} today="2026-03-10" subPath="?werte=unterschied" />);
      expect(cellsOf(/^Fixkosten/, name)).toEqual(['', euro('+12'), euro('−900'), euro('−888')]);
      expect(cellsOf('Summe Ausgaben', name)).toEqual(['', euro('+12'), euro('−900'), euro('−888')]);
    });
  });
});

describe('OverviewView: the view in the address (D18)', () => {
  it('selects the second and the third view for "werte=budget" and "werte=unterschied"', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?werte=budget" />);
    expect(selected()).toEqual(['Budget']);
    expect(table(BUDGET)).toBeInTheDocument();
    unmount();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath="?von=2026-01&bis=2026-12&werte=unterschied" />);
    expect(selected()).toEqual(['Unterschied zum Budget']);
    expect(table(DIFFERENCE)).toBeInTheDocument();
  });

  it.each(['?werte=gebucht', '?werte=standard', '?werte=', '?werte=BUDGET', '?werte=uebrig'])('counts the value "%s" as the default view', (subPath) => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={subPath} />);
    expect(selected()).toEqual(['Gebucht']);
    expect(table(BOOKED)).toBeInTheDocument();
  });

  it('replaces the hash on a change of the view, without an entry in the browser history', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(valueButton('Budget'));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?werte=budget');
    await user.click(valueButton('Unterschied zum Budget'));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?werte=unterschied');
    // The default view has no parameter.
    await user.click(valueButton('Gebucht'));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht');
    expect(onReplace).toHaveBeenCalledTimes(3);
    expect(onNavigate).not.toHaveBeenCalled();
  });

  it('keeps each other parameter on a change of the view', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const base = '?von=2026-01&bis=2026-06&q=gruppe%3Afixkosten&zu=Variabel';
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={base} onReplace={onReplace} />);
    await user.click(valueButton('Unterschied zum Budget'));
    expect(onReplace).toHaveBeenLastCalledWith(`#budget/uebersicht${base}&werte=unterschied`);
    expect(searchBox()).toHaveValue('gruppe:fixkosten');
    expect(table('Unterschied zum Budget nach Kategorie und Monat, Jänner–Juni 2026')).toBeInTheDocument();
  });

  it('keeps the view in each address of a sequence without a reload: view, search, group, period', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(valueButton('Budget'));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?werte=budget');
    // The page gets no new address from the app after a replace.
    await user.click(searchBox());
    await user.paste('miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?q=miete&werte=budget');
    expect(selected()).toEqual(['Budget']);
    await user.click(screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?q=miete&zu=Fixkosten&werte=budget');
    await user.click(screen.getByRole('button', { name: /^Zeitraum auswählen, / }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?q=miete&zu=Fixkosten&werte=budget&von=2026-11&bis=2026-11');
  });

  it('keeps the view in the link of each tab, and after a click on a tab', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const { rerender } = renderWithEui(<OverviewView data={demo()} today="2026-12-07" onReplace={onReplace} />);
    await user.click(valueButton('Unterschied zum Budget'));
    const link = tab('Zeitraum');
    expect(link).toHaveAttribute('href', '#budget/uebersicht?werte=unterschied&tab=zeitraum');
    expect(tab('Monate')).toHaveAttribute('href', '#budget/uebersicht?werte=unterschied');
    // A click on the tab "Zeitraum": the app gives the page the query of the link.
    rerender(withEui(<OverviewView data={demo()} today="2026-12-07" subPath={queryOf(link)} onReplace={onReplace} />));
    expect(queryValues()).toBeNull();
    // A search on "Zeitraum" keeps the view in the address.
    await user.click(searchBox());
    await user.paste('miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?werte=unterschied&tab=zeitraum&q=miete');
    const back = tab('Monate');
    expect(back).toHaveAttribute('href', '#budget/uebersicht?werte=unterschied&q=miete');
    rerender(withEui(<OverviewView data={demo()} today="2026-12-07" subPath={queryOf(back)} onReplace={onReplace} />));
    expect(selected()).toEqual(['Unterschied zum Budget']);
    expect(cellsOf('Miete', DIFFERENCE)).toHaveLength(13);
  });
});

describe('OverviewView: a period without a budget (D7)', () => {
  it('shows no button group and the booked amounts', () => {
    renderWithEui(<OverviewView data={demoWithoutBudget()} today="2026-12-07" />);
    expect(queryValues()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Budget' })).toBeNull();
    expect(cellsOf('Miete', BOOKED)).toEqual([...Array<string>(12).fill(euro('1.150')), euro('13.800')]);
  });

  it.each(['?werte=budget', '?werte=unterschied'])('shows the booked amounts also with "%s" in the address', (subPath) => {
    renderWithEui(<OverviewView data={demoWithoutBudget()} today="2026-12-07" subPath={subPath} />);
    expect(queryValues()).toBeNull();
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(cellsOf('Miete', BOOKED)).toEqual([...Array<string>(12).fill(euro('1.150')), euro('13.800')]);
    expect(screen.queryByText(/minus Budget/)).toBeNull();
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

describe('ForecastView: the button group "Werte der Tabelle" (D17, D18, D21)', () => {
  const PERIOD = 'Jänner 2026–Dezember 2027';
  const FORECAST = `Forecast nach Kategorie und Monat, ${PERIOD}`;
  const FORECAST_BUDGET = `Budget nach Kategorie und Monat, ${PERIOD}`;
  const FORECAST_DIFFERENCE = `Unterschied zum Budget nach Kategorie und Monat, ${PERIOD}`;
  const view = (subPath?: string, onReplace = vi.fn()) => (
    <ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" subPath={subPath} onReplace={onReplace} />
  );

  it('shows the 3 views "Forecast", "Budget" and "Unterschied zum Budget", and "Forecast" is selected', () => {
    renderWithEui(view());
    expect(valueLabels()).toEqual(['Forecast', 'Budget', 'Unterschied zum Budget']);
    expect(selected()).toEqual(['Forecast']);
    expect(table(FORECAST)).toBeInTheDocument();
    expect(follows(searchBox(), values())).toBe(true);
    expect(follows(values(), countLine()!)).toBe(true);
  });

  it('shows no button group on the tab "Zeitraum"', () => {
    renderWithEui(view('?tab=zeitraum'));
    expect(queryValues()).toBeNull();
  });

  it('shows in "Budget" the budget of the book in 2026 and the budget of the plan in 2027', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    renderWithEui(view(undefined, onReplace));
    await user.click(valueButton('Budget'));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/forecast?werte=budget');
    expect(selected()).toEqual(['Budget']);
    expect(cellsOf('Energie', FORECAST_BUDGET)).toEqual([...Array<string>(24).fill(euro('165')), euro('3.960')]);
    // The insurance: a budget of 840 € in März 2026, and the plan has the budget of Jänner: 0 €.
    expect(cellsOf('Versicherung', FORECAST_BUDGET).filter((cell) => cell !== '')).toEqual([euro('840'), euro('840')]);
  });

  it('shows in "Unterschied zum Budget" forecast minus budget with its sign, and the text line of "Forecast"', () => {
    renderWithEui(view('?werte=unterschied'));
    expect(selected()).toEqual(['Unterschied zum Budget']);
    // 2026: booked minus budget; Dezember has no booking yet. 2027: the plan is the forecast.
    // "Summe": 4.075 − 3.960.
    expect(cellsOf('Energie', FORECAST_DIFFERENCE)).toEqual([
      ZERO,
      euro('+280'),
      ...Array<string>(9).fill(ZERO),
      euro('−165'),
      ...Array<string>(12).fill(ZERO),
      euro('+115'),
    ]);
    const note = screen.getByText(FORECAST_NOTE);
    expect(follows(table(FORECAST_DIFFERENCE), note)).toBe(true);
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it('shows no text line in the views "Forecast" and "Budget"', () => {
    const { unmount } = renderWithEui(view());
    expect(screen.queryByText(/minus Budget/)).toBeNull();
    unmount();
    renderWithEui(view('?werte=budget'));
    expect(screen.queryByText(/minus Budget/)).toBeNull();
  });

  it('keeps the view in each address: search, period and the link of a tab', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<ForecastView data={demo()} plan={demoPlan()} today="2026-12-07" onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(valueButton('Unterschied zum Budget'));
    await user.click(searchBox());
    await user.paste('miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/forecast?q=miete&werte=unterschied');
    expect(tab('Zeitraum')).toHaveAttribute('href', '#budget/forecast?q=miete&werte=unterschied&tab=zeitraum');
    await user.click(screen.getByRole('button', { name: /Jänner 2026–Dezember 2027$/ }));
    await user.click(within(await screen.findByRole('dialog')).getByText('Bis Planende (Juni 2028)'));
    expect(onNavigate).toHaveBeenCalledWith('#budget/forecast?q=miete&werte=unterschied&von=2026-01&bis=2028-06');
  });

  it('shows no button group and the view "Forecast" for a period without a budget month (D7)', () => {
    // The book has no budget entry, and the period ends before the first month of the plan.
    renderWithEui(
      <ForecastView data={demoWithoutBudget()} plan={demoPlan()} today="2026-12-07" subPath="?von=2026-01&bis=2026-11&werte=budget" />,
    );
    expect(queryValues()).toBeNull();
    expect(cellsOf('Miete', 'Forecast nach Kategorie und Monat, Jänner–November 2026')).toEqual([
      ...Array<string>(11).fill(euro('1.150')),
      euro('12.650'),
    ]);
  });
});
