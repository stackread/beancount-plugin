import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ERROR_STATES, NO_BOOK } from '../app/PageState';
import { BookDataProvider } from '../data/BookData';
import { demoHousehold } from '../demo/haushalt';
import { MINUS, NBSP } from '../format';
import { NOTE_MAX_SENTENCES, sentenceCount } from '../help/noteText';
import type { Book, ReportData } from '../report/types';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { expectDataNote } from '../test/dataNote';
import { follows } from '../test/domOrder';
import { watchNestingErrors } from '../test/nestingErrors';
import { OverviewPage, OverviewView } from './OverviewPage';
import { TERMS, tooltipText } from '../help/terms';
import {
  BUDGET_STATUS,
  budgetMonthsText,
  LAST_BOOKING_IMPORT_TEXT,
  LAST_BOOKING_LABEL,
  LAST_BOOKING_TITLE,
  lastBookingAgeText,
  overviewTables,
  periodText,
} from './overview';
import { periodRows } from './model';

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const withBook = (change: (book: Book) => Book): ReportData => ({ books: [change(demoHousehold())], isDemo: false });

/**
 * The query of the hash that selects the tab "Zeitraum" (spec #454): the tab with the two tables
 * of the period. Each test of these tables selects it. OverviewTabs.test.tsx has the tests of the
 * tabs and of the month table of the first tab.
 */
const ZEITRAUM = '?tab=zeitraum';
const INCOME = 'Einnahmen nach Kategorie, Jänner–Dezember 2026';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026';
/** EUI marks a part for a test with `data-test-subj`. */
const countLine = () => document.querySelector('[data-test-subj="overviewCount"]');
const table = (name: string) => screen.getByRole('table', { name });
const rowOf = (name: string | RegExp, tableName = EXPENSES) =>
  within(table(tableName)).getByRole('rowheader', { name }).closest('tr')!;
const cellsOf = (name: string | RegExp, tableName = EXPENSES) =>
  within(rowOf(name, tableName))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
/** "1.234 €" or "−80 €" as a number. */
const amount = (text: string): number =>
  Number(text.replace(`${NBSP}€`, '').replace(/\./g, '').replace(MINUS, '-').replace('+', '').replace('±', ''));

describe('OverviewView: page header (PG-1, Q11)', () => {
  it('shows the title, the last booked day and no action', () => {
    // A fixed date of today, the last booked day: the list of the buttons does not depend on the
    // day of the run (spec #457).
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Gebucht bis 7. Dezember 2026.')).toBeInTheDocument();
    // The page does not write (ST-2): the only buttons are the period, the search, the filters, the
    // help icons of the column titles and the group buttons. No button "Begriffe anzeigen" (Q11 of
    // spec #450). The tabs are links (spec #454): OverviewTabs.test.tsx has the list of the tab "Monate".
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Monate', 'Zeitraum']);
    const buttons = screen.getAllByRole('button').map((button) => button.textContent || button.getAttribute('aria-label'));
    expect(buttons).toEqual([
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

  it('starts with the chart and the panel of the tabs, not with a row of metrics (AP-1)', () => {
    const { container } = renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(container.querySelector('.euiStat')).toBeNull();
    // The headings: the page title and the title of the chart (ticket #205).
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Übersicht',
      'Gebucht in € je Monat nach Gruppe, Jänner–Dezember 2026',
    ]);
  });
});

describe('OverviewView: the demo book (PT-16)', () => {
  it('shows the count line "18 Kategorien" (TB-2)', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
  });

  it('shows two tables in one panel: income, then the expense groups (V3)', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const headers = (name: string) =>
      within(table(name))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Budget', 'Eingenommen', 'Unterschied zum Budget']);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Budget', 'Ausgegeben', 'Übrig', 'Status']);
    expect(table(INCOME).closest('.euiPanel')).toBe(table(EXPENSES).closest('.euiPanel'));
    expect(table(INCOME).compareDocumentPosition(table(EXPENSES)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows 4 group rows with the count of their categories', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect([...document.querySelectorAll('[data-test-subj="periodTableGroupRow"]')]).toHaveLength(4);
    expect(rowOf(/^Einnahmen/, INCOME)).toHaveTextContent('Einnahmen (4)');
    expect(rowOf(/^Fixkosten/)).toHaveTextContent('Fixkosten (5)');
    expect(rowOf(/^Variabel/)).toHaveTextContent('Variabel (7)');
    expect(rowOf(/^Sparen und Kredit/)).toHaveTextContent('Sparen und Kredit (2)');
  });

  it('shows in each group row the sums of its categories, and in the footer the sums of the expenses', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const footer = [0, 0, 0];
    for (const [tableName, group] of [
      [INCOME, 'Einnahmen'],
      [EXPENSES, 'Fixkosten'],
      [EXPENSES, 'Variabel'],
      [EXPENSES, 'Sparen und Kredit'],
    ] as const) {
      const rows = within(table(tableName)).getAllByRole('row');
      const start = rows.indexOf(rowOf(new RegExp(`^${group}`), tableName));
      const sums = [0, 0, 0];
      let count = 0;
      for (const row of rows.slice(start + 1)) {
        if (row.getAttribute('data-test-subj') === 'periodTableGroupRow' || row.closest('tfoot')) break;
        const cells = within(row).getAllByRole('cell');
        sums.forEach((_, index) => (sums[index] += amount(cells[index].textContent ?? '')));
        count += 1;
      }
      expect(count, group).toBeGreaterThan(0);
      expect(cellsOf(new RegExp(`^${group}`), tableName).slice(0, 3).map(amount), group).toEqual(sums);
      if (tableName === EXPENSES) sums.forEach((value, index) => (footer[index] += value));
    }
    expect(cellsOf('Summe Ausgaben').slice(0, 3).map(amount)).toEqual(footer);
    // "Übrig" of each sum is its budget minus its spent amount.
    expect(footer[2]).toBe(footer[0] - footer[1]);
  });

  it('shows "Übrig" without "+" and "Unterschied zum Budget" with a sign (R9, F-4)', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(cellsOf('Internet und Telefon')[2]).toBe(`62${NBSP}€`);
    expect(cellsOf('Miete')[2]).toBe(`0${NBSP}€`);
    expect(cellsOf('Energie')[2]).toBe(`${MINUS}115${NBSP}€`);
    expect(cellsOf('Gehalt Teilzeit', INCOME)[2]).toBe(`±0${NBSP}€`);
    expect(cellsOf('Gehalt Vollzeit', INCOME)[2]).toBe(`${MINUS}2.840${NBSP}€`);
    expect(table(EXPENSES).textContent).not.toContain('+');
  });

  it('marks a category above its budget with the badge "Über Budget", an icon and a tooltip (CR-4, V15)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const [budget, spent, , status] = cellsOf('Energie');
    expect(amount(spent)).toBeGreaterThan(amount(budget));
    expect(status).toBe('Über Budget');
    const badge = within(rowOf('Energie')).getByText('Über Budget').closest('.euiBadge') as HTMLElement;
    expect(badge.querySelector('svg.euiBadge__icon')).not.toBeNull();
    await user.hover(badge);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Über Budget. Frag im Chat nach den Buchungen dieser Kategorie, oder pass das Budget in einem neuen Plan an.',
    );
  });

  it('shows a status with a text in each expense row, and no status in an income row', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const labels = Object.values(BUDGET_STATUS).map((value) => value.label);
    for (const row of within(table(EXPENSES)).getAllByRole('row')) {
      if (row.closest('thead, tfoot') || row.getAttribute('data-test-subj') === 'periodTableGroupRow') continue;
      expect(labels).toContain(within(row).getAllByRole('cell')[3].textContent);
    }
    expect(table(INCOME).querySelector('.euiBadge')).toBeNull();
  });

  it('shows the count of the categories over the budget in the group row', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(cellsOf(/^Fixkosten/)[3]).toBe('1 über Budget');
    expect(cellsOf(/^Variabel/)[3]).toBe('2 über Budget');
    expect(cellsOf(/^Sparen und Kredit/)[3]).toBe('');
  });
});

describe('OverviewView: group rows that collapse', () => {
  it.each([
    ['the mouse', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => user.click(button)],
    ['Enter', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => (act(() => button.focus()), user.keyboard('{Enter}'))],
    ['Space', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => (act(() => button.focus()), user.keyboard(' '))],
  ])('hides the categories of a group with %s and sets aria-expanded to false', async (_, activate) => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(within(table(EXPENSES)).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
    await activate(user, screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(table(EXPENSES)).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    // The other groups, the count line and the footer do not change.
    expect(within(table(EXPENSES)).getByRole('rowheader', { name: 'Lebensmittel' })).toBeInTheDocument();
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
    expect(screen.getByRole('button', { name: 'Gruppe Variabel einklappen' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('collapses the income group in its own table', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    await user.click(screen.getByRole('button', { name: 'Gruppe Einnahmen einklappen' }));
    expect(within(table(INCOME)).queryByRole('rowheader', { name: 'Familienbeihilfe' })).toBeNull();
    expect(within(table(INCOME)).getAllByRole('row')).toHaveLength(2);
  });
});

/** The help icon of a column title: the element that takes the keyboard focus. */
const helpIcon = (column: string, tableName: string) =>
  within(table(tableName)).getByLabelText(`Erklärung zu ${column}`).closest<HTMLElement>('[tabindex]')!;

describe('OverviewView: the definitions of the column titles (H-4 to H-6, Q11 of spec #450)', () => {
  const HELP: Array<[string, string, string]> = [
    [INCOME, 'Budget', 'Budget: der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht. Ein freigegebener Plan schreibt ihn ins Haushaltsbuch. Der laufende Monat zählt mit seinem ganzen Budget.'],
    [INCOME, 'Eingenommen', 'Eingenommen: die Summe der gebuchten Einnahmen der Kategorie im Zeitraum.'],
    [INCOME, 'Unterschied zum Budget', 'Unterschied zum Budget: Eingenommen minus Budget. Ein Betrag mit „+“ liegt über dem Budget.'],
    [EXPENSES, 'Budget', 'Budget: der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht. Ein freigegebener Plan schreibt ihn ins Haushaltsbuch. Der laufende Monat zählt mit seinem ganzen Budget.'],
    [EXPENSES, 'Ausgegeben', 'Ausgegeben: die Summe der gebuchten Ausgaben der Kategorie im Zeitraum.'],
    [EXPENSES, 'Übrig', 'Übrig: Budget minus Ausgegeben. Ein Betrag mit „−“ heißt: Die Kategorie ist über dem Budget oder hat kein Budget.'],
  ];

  it('has no button "Begriffe anzeigen"', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(screen.queryByRole('button', { name: 'Begriffe anzeigen' })).toBeNull();
    expect(screen.queryByText('Begriffe anzeigen')).toBeNull();
  });

  it.each(HELP)('%s: the title "%s" has a help icon with a tooltip that starts with the term', async (tableName, column, text) => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const icon = helpIcon(column, tableName);
    // H-4: the icon is in the cell of its column title.
    expect(icon.closest('th')).toHaveTextContent(column);
    await user.hover(icon);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
    expect(text.startsWith(`${column}: `)).toBe(true);
  });

  it('gives each help icon the keyboard focus, and the focus shows the tooltip (PG-12)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" subPath={ZEITRAUM} />);
    const icons = HELP.map(([tableName, column]) => helpIcon(column, tableName));
    // The Tab key reaches each icon, in the order of the columns.
    const reached: Element[] = [];
    for (let step = 0; step < 60 && reached.length < icons.length; step += 1) {
      await user.tab();
      if (icons.includes(document.activeElement as HTMLElement)) reached.push(document.activeElement!);
    }
    expect(reached).toEqual(icons);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(tooltipText(TERMS.remaining));
  });

  it('has a definition for each amount column, from src/help/terms.ts', () => {
    const tables = overviewTables(periodRows(demo().books, { from: '2026-01', to: '2026-12' }), { from: '2026-01', to: '2026-12' });
    const texts = Object.values(TERMS).map(tooltipText);
    for (const column of [...tables.income!.columns, ...tables.expenses!.columns]) {
      expect(texts, column.name).toContain(column.help);
      expect(column.help?.startsWith(`${column.name}: `), column.name).toBe(true);
    }
  });
});

describe('OverviewView: states', () => {
  it('shows the empty state "Keine Buchungen in diesem Zeitraum" under the page header (ST-1, ST-2)', () => {
    renderWithEui(
      <OverviewView
        today="2026-12-07"
        data={withBook((book) => ({
          ...book,
          transactions: [],
          categories: book.categories.map((category) => ({ ...category, budget: category.budget.map(() => 0) })),
        }))}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Das Haushaltsbuch hat für Jänner–Dezember 2026 keine Buchung und kein Budget. Importiere im Chat einen Kontoauszug.',
      ),
    ).toBeInTheDocument();
    // In the running year only the chat has the action: no button but the period control.
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Jänner–Dezember 2026']);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the empty state without a period for data without a book', () => {
    renderWithEui(<OverviewView data={{ books: [], isDemo: false }} />);
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.queryByText(/Gebucht bis/)).toBeNull();
  });

  it('shows only the expense table for a book without income', () => {
    renderWithEui(
      <OverviewView
        subPath={ZEITRAUM}
        data={withBook((book) => ({ ...book, categories: book.categories.filter((category) => category.kind === 'expense') }))}
      />,
    );
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(table(EXPENSES)).toBeInTheDocument();
    expect(countLine()).toHaveTextContent(/^14 Kategorien$/);
  });

  it('writes the count line with the singular for a book with one category', () => {
    renderWithEui(
      <OverviewView
        data={withBook((book) => ({ ...book, categories: book.categories.filter((category) => category.label === 'Miete') }))}
      />,
    );
    expect(countLine()).toHaveTextContent(/^1 Kategorie$/);
  });

  it('shows the period up to the running month in the names of the tables (Q11)', () => {
    renderWithEui(<OverviewView data={withBook((book) => ({ ...book, today: '2026-03-10' }))} subPath={ZEITRAUM} />);
    expect(screen.getByRole('table', { name: 'Einnahmen nach Kategorie, Jänner–März 2026' })).toBeInTheDocument();
    expect(screen.getByText('Gebucht bis 10. März 2026.')).toBeInTheDocument();
  });

  it('shows the error banner of a local book that cannot be read (E-16)', () => {
    renderWithEui(<OverviewView data={{ ...demo(), loadError: { line: 3 } }} subPath={ZEITRAUM} />);
    expect(screen.getByText('Das Buch kann nicht gelesen werden')).toBeInTheDocument();
    expect(screen.getByText(/Bis dahin zeigt die Seite „Übersicht“ das Testbuch\./)).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });
});

describe('OverviewPage: states of the data (ST-4, E-15)', () => {
  function renderPage(source: FakeSource) {
    return renderWithEui(
      <BookDataProvider source={source}>
        <OverviewPage />
      </BookDataProvider>,
    );
  }

  it('shows a skeleton with the label "Übersicht wird geladen" under the page header, then the tables', async () => {
    renderPage(new FakeSource());
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Übersicht wird geladen' })).toBeInTheDocument();
    expect(await screen.findByText('18 Kategorien')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows "Noch kein Buch" under the page header when the directory has no book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
  });

  it('shows the error state under the page header when the tool fails', async () => {
    const source = new FakeSource();
    source.reportAnswer = 'tool';
    renderPage(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
  });
});

describe('texts of the page', () => {
  it('writes a period of one month and of more months (F-10)', () => {
    expect(periodText({ from: '2026-12', to: '2026-12' })).toBe('Dezember 2026');
    expect(periodText({ from: '2026-01', to: '2026-12' })).toBe('Jänner–Dezember 2026');
    expect(periodText({ from: '2025-11', to: '2026-02' })).toBe('November 2025–Februar 2026');
  });

  it('writes the tooltip of a group for one and for more categories over the budget', () => {
    const rows = periodRows(demo().books, { from: '2026-01', to: '2026-12' });
    const groups = overviewTables(rows, { from: '2026-01', to: '2026-12' }).expenses!.groups;
    expect(groups.map((group) => group.warning)).toEqual([
      { label: '1 über Budget', tooltip: '1 von 5 Kategorien dieser Gruppe ist über dem Budget.' },
      { label: '2 über Budget', tooltip: '2 von 7 Kategorien dieser Gruppe sind über dem Budget.' },
      undefined,
    ]);
    const single = overviewTables(rows.filter((row) => row.label === 'Energie'), { from: '2026-01', to: '2026-12' });
    expect(single.expenses!.groups[0].warning?.tooltip).toBe('Die Kategorie dieser Gruppe ist über dem Budget.');
  });
});

describe('OverviewView: the period (ticket #203, FL-8, PG-3)', () => {
  const button = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });

  it('shows the running year up to the running month without a period in the hash (Q11)', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    expect(button()).toHaveTextContent('Jänner–Dezember 2026');
    expect(table(EXPENSES)).toBeInTheDocument();
  });

  it('writes "von" and "bis" into the hash when the user selects "Letzter Monat"', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} onNavigate={onNavigate} />);
    await user.click(button());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?von=2026-11&bis=2026-11');
  });

  it('shows the values of the period of the hash (a reload keeps it)', () => {
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-11&bis=2026-11&tab=zeitraum" />);
    expect(button()).toHaveTextContent(/^November 2026$/);
    const november = 'Ausgaben nach Gruppe und Kategorie, November 2026';
    expect(table(november)).toBeInTheDocument();
    const rows = periodRows(demo().books, { from: '2026-11', to: '2026-11' });
    const miete = rows.find((row) => row.label === 'Miete')!;
    expect(amount(cellsOf('Miete', november)[0])).toBe(miete.budget);
    expect(amount(cellsOf('Miete', november)[1])).toBe(miete.booked);
  });

  it('keeps the other parameters of the hash, for example the search', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?q=miete" onNavigate={onNavigate} />);
    await user.click(button());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Dieser Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?q=miete&von=2026-12&bis=2026-12');
  });

  it('gives the default period for a wrong value in the hash', () => {
    for (const subPath of ['?von=2026-13&bis=2026-12', '?von=2026-05&bis=2026-03', '?von=2026-01&bis=2027-06', '?von=x']) {
      const { unmount } = renderWithEui(<OverviewView data={demo()} subPath={subPath} />);
      expect(button()).toHaveTextContent('Jänner–Dezember 2026');
      unmount();
    }
  });

  it('shows the empty state with the action "Dieses Jahr anzeigen" for a period without data (ST-2)', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?von=2020-01&bis=2020-12" onNavigate={onNavigate} />);
    expect(button()).toHaveTextContent('Jänner–Dezember 2020');
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Das Haushaltsbuch hat für Jänner–Dezember 2020 keine Buchung und kein Budget.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Dieses Jahr anzeigen' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?von=2026-01&bis=2026-12');
  });
});

describe('OverviewView: a period without budget months (V5, V20, ticket #206)', () => {
  const noBudget = (): ReportData =>
    withBook((book) => ({
      ...book,
      categories: book.categories.map((category) => ({ ...category, budget: category.budget.map(() => 0) })),
    }));

  it('shows only the booked amounts: no column "Budget", "Übrig" or "Status"', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath={ZEITRAUM} />);
    const headers = (name: string) =>
      within(table(name))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Eingenommen']);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Ausgegeben']);
    expect(screen.queryByText('Ohne Budget')).toBeNull();
    expect(screen.queryByText(/über Budget/i)).toBeNull();
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toBeNull();
  });

  it('shows no toggle: only the menu "Gruppe" stays in the filter group', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" />);
    expect(screen.queryByRole('button', { name: /^Über Budget/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Ohne Budget/ })).toBeNull();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toContain('Gruppe4');
  });

  it('shows a help icon only at the columns that show', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath={ZEITRAUM} />);
    expect(screen.getByLabelText('Erklärung zu Eingenommen')).toBeInTheDocument();
    expect(screen.getByLabelText('Erklärung zu Ausgegeben')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Erklärung zu /)).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Begriffe anzeigen' })).toBeNull();
  });

  it('has a search with only the fields that show: a budget field is an error', async () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath="?q=budget%3E0&tab=zeitraum" />);
    // The error shows after a pause (E-17). The tables keep each category.
    expect(await screen.findByText(/budget/i, { selector: '.euiFormErrorText' }, { timeout: 3000 })).toBeInTheDocument();
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath="?q=ausgegeben%3E1000&tab=zeitraum" />);
    expect(screen.getAllByRole('table').length).toBeGreaterThan(0);
  });
});

describe('OverviewView: a period with budget entries only in some months (V20, F-11)', () => {
  const book: Book = {
    year: 2026,
    today: '2026-03-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [
      { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', kind: 'expense', group: 'Variabel', budget: [0, 400, 400, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: [0, 900, 900, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    ],
    transactions: [
      { date: '2026-01-10', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 1000 },
      { date: '2026-02-10', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 300 },
      { date: '2026-03-02', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 100 },
      { date: '2026-02-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900 },
    ],
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
  };
  const data: ReportData = { books: [book], isDemo: false };
  const tableName = 'Ausgaben nach Gruppe und Kategorie, Jänner–März 2026';

  it('names the budget months in a text line under the tables', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" subPath={ZEITRAUM} />);
    // H-35: the text line has the form of DataNote.
    expect(expectDataNote('overviewBudgetMonths')).toHaveTextContent(
      'Budget und Status zählen nur die Monate mit Budget: Februar–März 2026.',
    );
  });

  it('gives the status of a row only from the budget months', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" subPath={ZEITRAUM} />);
    // 1.400 € booked in the period, but only 400 € in Februar and März, against a budget of 800 €.
    expect(cellsOf('Lebensmittel', tableName)).toEqual([`800${NBSP}€`, `1.400${NBSP}€`, `${MINUS}600${NBSP}€`, 'Im Budget']);
  });

  it('shows no text line when each month of the period has budget entries', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" subPath="?von=2026-02&bis=2026-03&tab=zeitraum" />);
    expect(screen.getByRole('table', { name: 'Ausgaben nach Gruppe und Kategorie, Februar–März 2026' })).toBeInTheDocument();
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toBeNull();
  });
});

describe('OverviewView: the age of the last booking (spec #457)', () => {
  const sentence = () => screen.getByText('Gebucht bis 7. Dezember 2026.');
  const infoButton = () => screen.getByRole('button', { name: LAST_BOOKING_LABEL });
  /** The part of the page title that takes the focus from code: an element in the heading. */
  const title = () => within(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).getByText('Übersicht');
  /** The paragraphs of the content of a popover, without the hint of EUI for a screen reader. */
  const paragraphs = (popover: HTMLElement) =>
    within(popover)
      .getAllByRole('paragraph')
      .filter((paragraph) => paragraph.id !== popover.getAttribute('aria-describedby'))
      .map((paragraph) => paragraph.textContent);

  it('shows no callout of old data when today is 6 days after the last booked day (D1)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    expect(document.querySelector('[data-test-subj="overviewStaleData"]')).toBeNull();
    expect(screen.queryByText(/Letzte Buchung vor/)).toBeNull();
    // The sentence of the import shows only in the popover.
    expect(screen.queryByText(LAST_BOOKING_IMPORT_TEXT)).toBeNull();
  });

  it('shows the information icon directly after the sentence of the page header (D3, D6, D9)', () => {
    const nesting = watchNestingErrors();
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    const button = infoButton();
    expect(button.tagName).toBe('BUTTON');
    // H-7: an icon in the primary color. The test of InfoPopover checks the name of the icon.
    expect(button.querySelector('svg, [data-euiicon-type]')).not.toBeNull();
    expect(button.className).toMatch(/primary/);
    // The button is the first control after the sentence, and the first stop of the Tab key.
    expect(follows(sentence(), button)).toBe(true);
    expect(screen.getAllByRole('button')[0]).toBe(button);
    // D9: valid HTML. The sentence is one paragraph, and the button is not in a paragraph.
    expect(sentence().tagName).toBe('P');
    expect(button.closest('p')).toBeNull();
    expect(nesting.errors()).toEqual([]);
    nesting.restore();
  });

  it('opens a popover with the title, the age of the last booking and the import sentence (D5)', async () => {
    const nesting = watchNestingErrors();
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(infoButton());
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    expect(paragraphs(popover)).toEqual([
      `Die letzte Buchung ist 6${NBSP}Tage her.`,
      LAST_BOOKING_IMPORT_TEXT,
    ]);
    // ST-2, H-10: the import is in the chat, so the popover has no button and no footer.
    expect(within(popover).queryByRole('button')).toBeNull();
    expect(within(popover).queryByRole('link')).toBeNull();
    expect(nesting.errors()).toEqual([]);
    nesting.restore();
  });

  it('writes "1 Tag" when today is 1 day after the last booked day (F-7)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-08" />);
    await user.click(infoButton());
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    expect(paragraphs(popover)[0]).toBe(`Die letzte Buchung ist 1${NBSP}Tag her.`);
  });

  it('shows no information icon when today is the last booked day (D3)', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(sentence()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: LAST_BOOKING_LABEL })).toBeNull();
  });

  it('shows no sentence and no information icon without a last booked day (D3)', () => {
    renderWithEui(<OverviewView data={{ books: [], isDemo: false }} today="2026-12-13" />);
    expect(screen.queryByText(/Gebucht bis/)).toBeNull();
    expect(screen.queryByRole('button', { name: LAST_BOOKING_LABEL })).toBeNull();
  });

  it('shows the information icon also above the empty state of a period without data', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-08" subPath="?von=2020-01&bis=2020-02" />);
    const empty = screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 });
    expect(follows(infoButton(), empty)).toBe(true);
    // The empty state keeps its text.
    expect(screen.getByText('Das Haushaltsbuch hat für Jänner–Februar 2020 keine Buchung und kein Budget.')).toBeInTheDocument();
  });

  it('opens with the Enter key and closes with Escape; the focus goes back to the icon (PG-12)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    await user.tab();
    expect(infoButton()).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await waitFor(() => expect(infoButton()).toHaveFocus());
  });

  it('closes on a second click on the icon and on a click outside (D6)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    await user.click(infoButton());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(infoButton());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await user.click(infoButton());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(countLine()!);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('removes the open popover with its icon when new data are of today; the focus goes to the page title (D7)', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    const heading = title();
    await user.click(infoButton());
    const popover = await screen.findByRole('dialog', { name: LAST_BOOKING_TITLE });
    await waitFor(() => expect(popover.contains(document.activeElement)).toBe(true));
    // HS-10: the book changes, and the page shows the new data without a click.
    rerender(withEui(<OverviewView data={withBook((book) => ({ ...book, today: '2026-12-13' }))} today="2026-12-13" />));
    expect(screen.getByText('Gebucht bis 13. Dezember 2026.')).toBeInTheDocument();
    // The page is the same page: its title is the same element.
    expect(title()).toBe(heading);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByRole('button', { name: LAST_BOOKING_LABEL })).toBeNull();
    await waitFor(() => expect(title()).toHaveFocus());
  });

  it('does not make the page title a stop of the Tab key (D7)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    expect(title().tabIndex).toBe(-1);
    await user.tab();
    expect(title()).not.toHaveFocus();
  });
});

describe('texts of the states (ticket #206)', () => {
  it('writes the age of the last booking with the singular and the plural (F-7, F-13)', () => {
    expect(lastBookingAgeText(1)).toBe(`Die letzte Buchung ist 1${NBSP}Tag her.`);
    expect(lastBookingAgeText(6)).toBe(`Die letzte Buchung ist 6${NBSP}Tage her.`);
    expect(lastBookingAgeText(1234)).toBe(`Die letzte Buchung ist 1.234${NBSP}Tage her.`);
  });

  it('has the title, the accessible name and the import sentence of the popover (H-8, CR-2, ST-2)', () => {
    expect(LAST_BOOKING_TITLE).toBe('Letzte Buchung');
    expect(LAST_BOOKING_LABEL).toBe('Letzte Buchung anzeigen');
    expect(LAST_BOOKING_IMPORT_TEXT).toBe('Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell.');
  });

  it('writes the budget months as runs, and no text for all or no months', () => {
    expect(budgetMonthsText(['2027-01', '2027-02', '2027-12'], 24)).toBe(
      'Budget und Status zählen nur die Monate mit Budget: Jänner–Februar 2027, Dezember 2027.',
    );
    // H-35: a text line has 2 sentences at maximum.
    expect(sentenceCount(budgetMonthsText(['2027-01', '2027-02', '2027-12'], 24)!)).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
    expect(budgetMonthsText(['2027-01'], 1)).toBeNull();
    expect(budgetMonthsText([], 12)).toBeNull();
  });
});
