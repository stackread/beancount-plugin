// Tests of the search and the filters of the page "Budget > Übersicht" (ticket #204 of spec #132).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import type { Book, ReportData } from '../report/types';
import { renderWithEui } from '../test/renderWithEui';
import { showSyntaxHelp } from '../test/syntaxHelp';
import { QUERY_ERROR_DELAY_MS } from '../list/useQuerySearch';
import { OverviewView } from './OverviewPage';

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const withBook = (change: (book: Book) => Book): ReportData => ({ books: [change(demoHousehold())], isDemo: false });
/** The demo book with "Geschenke" without a budget: one category "Ohne Budget". */
const withoutBudget = () =>
  withBook((book) => ({
    ...book,
    categories: book.categories.map((category) =>
      category.label === 'Geschenke' ? { ...category, budget: category.budget.map(() => 0) } : category,
    ),
  }));

/**
 * The query of the hash that selects the tab "Zeitraum" (spec #454): the tab with the two tables
 * of the period. Each test that reads these tables selects it. OverviewTabs.test.tsx has the tests
 * of the search on the tab "Monate".
 */
const ZEITRAUM = '?tab=zeitraum';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026';
const INCOME = 'Einnahmen nach Kategorie, Jänner–Dezember 2026';
const searchBox = () => screen.getByRole('combobox', { name: 'Kategorien durchsuchen' }) as HTMLInputElement;
const countLine = () => document.querySelector('[data-test-subj="overviewCount"]');
const toggle = (name: RegExp) => screen.getByRole('button', { name });
const OVER = /^Über Budget/;
/** The menu button: EUI adds the number of its values to its name. */
const groupMenu = () => screen.getByRole('button', { name: /^Gruppe \d/ });
const NONE = /^Ohne Budget/;
/** The names of the rows of the expense table, group rows included. */
const expenseRows = () =>
  within(screen.getByRole('table', { name: EXPENSES }))
    .getAllByRole('rowheader')
    .map((cell) => cell.textContent?.trim())
    .filter((name) => name !== 'Summe Ausgaben');

afterEach(() => {
  vi.useRealTimers();
});

describe('OverviewView: place of the search (spec #454, D8: it replaces V19)', () => {
  it('shows the search field in the panel of the tabs, below the tabs and above the tables', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const field = searchBox();
    expect(field).toHaveAttribute('placeholder', 'kategorie:gehalt');
    expect(field.compareDocumentPosition(screen.getByRole('table', { name: INCOME })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('tablist').compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field.closest('.euiPanel')).toBe(screen.getByRole('tablist').closest('.euiPanel'));
  });

  it('shows the chart above the search, and the count line between the search and the first table', () => {
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} />);
    const chart = document.querySelector('.echChart')!;
    const isBefore = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(isBefore(chart, searchBox())).toBe(true);
    expect(isBefore(searchBox(), countLine()!)).toBe(true);
    expect(isBefore(countLine()!, screen.getByRole('table', { name: INCOME }))).toBe(true);
  });
});

describe('OverviewView: the count line with "Filter zurücksetzen" (TB-2, FL-9, spec #451)', () => {
  const resetButton = () => screen.queryByRole('button', { name: 'Filter zurücksetzen' });

  it('shows the number of categories without a search, and no reset', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(countLine()?.textContent).toBe('18 Kategorien');
    expect(resetButton()).toBeNull();
  });

  it('shows "1 von 18 Kategorien" and the reset during a search, and the reset shows all categories', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-01&bis=2026-12&q=miete&zu=Variabel&tab=zeitraum" onReplace={onReplace} />);
    expect(countLine()?.textContent).toBe('1 von 18 Kategorien');
    expect(resetButton()!.compareDocumentPosition(screen.getByRole('table', { name: EXPENSES })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.click(resetButton()!);
    expect(searchBox()).toHaveValue('');
    expect(countLine()?.textContent).toBe('18 Kategorien');
    expect(resetButton()).toBeNull();
    // The period, the collapsed groups and the tab stay.
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?von=2026-01&bis=2026-12&zu=Variabel&tab=zeitraum');
  });
});

describe('OverviewView: the toggles "Über Budget" and "Ohne Budget" (V16, V29, V30)', () => {
  it('writes status:"über budget" into the search and shows only these categories and their groups', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} onReplace={onReplace} />);
    const over = toggle(OVER);
    expect(over).toHaveTextContent('Über Budget (3)');
    expect(over).toHaveAttribute('aria-pressed', 'false');
    expect(over.querySelector('.euiIcon')).toBeNull();

    await user.click(over);
    expect(searchBox()).toHaveValue('status:"über budget"');
    expect(toggle(OVER)).toHaveAttribute('aria-pressed', 'true');
    // CR-4: a check icon marks the pressed toggle. Its label stays (A-12).
    // EUI loads the icon once and then draws it from its cache, without `data-icon-type`.
    expect(toggle(OVER).querySelector('.euiIcon')).not.toBeNull();
    expect(toggle(NONE).querySelector('.euiIcon')).toBeNull();
    expect(toggle(OVER)).toHaveTextContent('Über Budget (3)');
    expect(expenseRows()).toEqual(['Fixkosten (1)', 'Energie', 'Variabel (2)', 'Urlaub', 'Freizeit']);
    expect(screen.queryByRole('table', { name: INCOME })).toBeNull();
    expect(countLine()).toHaveTextContent('3 von 18 Kategorien');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?tab=zeitraum&q=status%3A%22%C3%BCber+budget%22');

    // A second click removes the clause again (FL-9).
    await user.click(toggle(OVER));
    expect(searchBox()).toHaveValue('');
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?tab=zeitraum');
  });

  it('removes the text and each filter with the clear button of the search field (V28)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={withoutBudget()} onReplace={vi.fn()} />);
    await user.click(toggle(OVER));
    await user.click(toggle(NONE));
    expect(searchBox()).toHaveValue('status:("über budget" ODER "ohne budget")');
    await user.click(screen.getByRole('button', { name: 'Suche leeren' }));
    expect(searchBox()).toHaveValue('');
    expect(toggle(OVER)).toHaveAttribute('aria-pressed', 'false');
    expect(toggle(NONE)).toHaveAttribute('aria-pressed', 'false');
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
  });

  it('combines the two toggles in one clause, and a free word stays', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={withoutBudget()} subPath="?q=variabel&tab=zeitraum" onReplace={vi.fn()} />);
    expect(toggle(NONE)).toHaveTextContent('Ohne Budget (1)');
    await user.click(toggle(NONE));
    expect(searchBox()).toHaveValue('variabel status:"ohne budget"');
    expect(expenseRows()).toEqual(['Variabel (1)', 'Geschenke']);
    await user.click(toggle(OVER));
    expect(searchBox()).toHaveValue('variabel status:("ohne budget" ODER "über budget")');
    expect(expenseRows()).toEqual(['Variabel (3)', 'Urlaub', 'Freizeit', 'Geschenke']);
    await user.click(toggle(NONE));
    expect(searchBox()).toHaveValue('variabel status:"über budget"');
  });

  it('shows "Über Budget" without a count when no category is over the budget (V29)', () => {
    const data = withBook((book) => ({
      ...book,
      categories: book.categories.map((category) => ({ ...category, budget: category.budget.map((value) => value * 10) })),
    }));
    renderWithEui(<OverviewView data={data} />);
    expect(toggle(OVER).textContent).toBe('Über Budget');
    expect(toggle(NONE).textContent).toBe('Ohne Budget');
  });

  it('counts the rows that the toggle would show: the search without the status clause (T3)', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} subPath="?q=miete%20status%3Aohne" />);
    // "miete status:"über budget"" finds no row: Miete is in the budget.
    expect(toggle(OVER).textContent).toBe('Über Budget');
    unmount();
    renderWithEui(<OverviewView data={demo()} subPath="?q=gruppe%3Avariabel%20status%3Aohne" />);
    // "gruppe:variabel status:"über budget"" finds Urlaub and Freizeit.
    expect(toggle(OVER)).toHaveTextContent('Über Budget (2)');
  });

  it('presses a toggle only when the clause selects its value alone (T6)', () => {
    const { unmount } = renderWithEui(<OverviewView data={demo()} subPath="?q=status%3Abudget" />);
    expect(toggle(OVER)).toHaveAttribute('aria-pressed', 'false');
    expect(toggle(NONE)).toHaveAttribute('aria-pressed', 'false');
    unmount();
    // A typed clause marks its control (FL-9).
    renderWithEui(<OverviewView data={demo()} subPath="?q=status%3A%C3%BCber" />);
    expect(toggle(OVER)).toHaveAttribute('aria-pressed', 'true');
    expect(toggle(NONE)).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('OverviewView: the menu "Gruppe" (V30)', () => {
  it('marks "Variabel" for a typed gruppe:variabel', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} onReplace={vi.fn()} />);
    await user.type(searchBox(), 'gruppe:variabel');
    expect(expenseRows()[0]).toBe('Variabel (7)');
    await user.click(groupMenu());
    const menu = within(screen.getByRole('listbox', { name: 'Gruppe' }));
    expect(menu.getByRole('option', { name: /Variabel/ })).toHaveAttribute('aria-checked', 'true');
    expect(menu.getByRole('option', { name: /Fixkosten/ })).toHaveAttribute('aria-checked', 'false');
  });

  it('writes gruppe:(fixkosten ODER variabel) for two groups', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} onReplace={vi.fn()} />);
    await user.click(groupMenu());
    const menu = () => within(screen.getByRole('listbox', { name: 'Gruppe' }));
    // A list with a search field adds a hint for a screen reader to each option.
    expect(menu().getAllByRole('option').map((option) => option.textContent?.split('.')[0])).toEqual([
      'Einnahmen',
      'Fixkosten',
      'Variabel',
      'Sparen und Kredit',
    ]);
    await user.click(menu().getByRole('option', { name: /Fixkosten/ }));
    await user.click(menu().getByRole('option', { name: /Variabel/ }));
    expect(searchBox()).toHaveValue('gruppe:(fixkosten ODER variabel)');
    await user.click(menu().getByRole('option', { name: /Sparen und Kredit/ }));
    expect(searchBox()).toHaveValue('gruppe:(fixkosten ODER variabel ODER "sparen und kredit")');
    expect(countLine()).toHaveTextContent('14 von 18 Kategorien');
  });
});

describe('OverviewView: errors and the empty result (H-32, H-33, ST-2)', () => {
  it('shows an error under the field after the pause, and the tables keep the last result', async () => {
    vi.useFakeTimers();
    renderWithEui(<OverviewView data={demo()} subPath={ZEITRAUM} onReplace={vi.fn()} />);
    fireEvent.change(searchBox(), { target: { value: 'miete' } });
    expect(countLine()).toHaveTextContent('1 von 18 Kategorien');
    fireEvent.change(searchBox(), { target: { value: 'miete farbe:rot' } });
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS - 1);
    });
    expect(document.querySelector('.euiFormErrorText')).toBeNull();
    // Async: EUI updates the text of the filter buttons in a MutationObserver after the changes.
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    const error = document.querySelector('.euiFormErrorText');
    expect(error).toHaveTextContent('„farbe“ ist kein Feld dieser Liste.');
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(countLine()).toHaveTextContent('1 von 18 Kategorien, Ergebnis der letzten gültigen Suche');
    expect(expenseRows()).toEqual(['Fixkosten (1)', 'Miete']);
  });

  it('shows "Keine Kategorie gefunden" with the action "Filter zurücksetzen"', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} subPath="?q=xyz" onReplace={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Keine Kategorie gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Die Suche und die Filter lassen keine Kategorie übrig.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    // The search stays, so that the user can change it.
    expect(searchBox()).toHaveValue('xyz');
    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(searchBox()).toHaveValue('');
    expect(countLine()).toHaveTextContent(/^18 Kategorien$/);
  });
});

describe('OverviewView: the search and the collapsed groups in the hash (PG-3)', () => {
  it('shows the search and the collapsed groups of the hash after a reload', () => {
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-01&bis=2026-12&q=gruppe%3A%28fixkosten+ODER+variabel%29&zu=Fixkosten&tab=zeitraum" />);
    expect(searchBox()).toHaveValue('gruppe:(fixkosten ODER variabel)');
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
    expect(expenseRows()).toEqual(['Fixkosten (5)', 'Variabel (7)', 'Lebensmittel', 'Auto', 'Urlaub', 'Freizeit', 'Kleidung', 'Geschenke', 'Gesundheit']);
  });

  it('writes the search and the collapsed groups into the hash, with the period of the hash', async () => {
    const user = userEvent.setup();
    const onReplace = vi.fn();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-01&bis=2026-06" onReplace={onReplace} onNavigate={onNavigate} />);
    await user.click(screen.getByRole('button', { name: 'Gruppe Einnahmen einklappen' }));
    await user.click(screen.getByRole('button', { name: 'Gruppe Variabel einklappen' }));
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?von=2026-01&bis=2026-06&zu=Einnahmen,Variabel');
    await user.type(searchBox(), 'miete');
    expect(onReplace).toHaveBeenLastCalledWith('#budget/uebersicht?von=2026-01&bis=2026-06&q=miete&zu=Einnahmen,Variabel');
    // A typed key does not navigate: no entry in the browser history.
    expect(onNavigate).not.toHaveBeenCalled();
    // A new period keeps the search and the collapsed groups.
    await user.click(screen.getByRole('button', { name: /^Zeitraum auswählen, / }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Dieser Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?von=2026-12&bis=2026-12&q=miete&zu=Einnahmen,Variabel');
  });

  it('follows a new hash from outside, for example the back button', () => {
    const { rerender } = renderWithEui(<OverviewView data={demo()} subPath="?q=miete" />);
    expect(searchBox()).toHaveValue('miete');
    rerender(<OverviewView data={demo()} subPath="?q=auto&zu=Variabel" />);
    expect(searchBox()).toHaveValue('auto');
    expect(screen.getByRole('button', { name: 'Gruppe Variabel ausklappen' })).toBeInTheDocument();
  });
});

describe('OverviewView: the syntax reference (V31)', () => {
  it('opens "Suchsyntax der Kategorien" with the fields of the columns (H-28) and the status in quotes (T4)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} />);
    showSyntaxHelp(searchBox());
    const flyout = document.querySelector('.euiFlyout') as HTMLElement;
    const help = within(flyout);
    expect(help.getByRole('heading', { name: 'Suchsyntax der Kategorien', level: 2 })).toBeInTheDocument();
    const fields = [...flyout.querySelectorAll('dl')[0].querySelectorAll('dt code')].map((code) => code.textContent);
    expect(fields).toEqual(['kategorie', 'gruppe', 'budget', 'ausgegeben', 'eingenommen', 'übrig', 'unterschiedzumbudget', 'status']);
    expect(help.getByText('"über budget"', { selector: 'dd code' })).toBeInTheDocument();
    expect(help.getByText('Ein Wort ohne Feld sucht in Kategorie und Gruppe.')).toBeInTheDocument();
    expect(flyout.querySelector('.euiFlyoutFooter')).toBeNull();
    await user.click(help.getByRole('button', { name: 'Suchsyntax schließen' }));
    await waitFor(() => expect(document.querySelector('.euiFlyout')).toBeNull());
    await waitFor(() => expect(searchBox()).toHaveFocus());
  });
});
