import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { BookDataProvider } from '../data/BookData';
import { formatAmount, formatWholeAmount, MINUS } from '../format';
import { NOTE_MAX_SENTENCES, sentenceCount } from '../help/noteText';
import { entriesOfPeriod, isAccountOrBelow } from '../report/entries';
import type { ReportData } from '../report/types';
import { reportSource } from '../test/fakeSource';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';
import { SHOW_ALL_ACCOUNTS } from './AccountFilter';
import { accountOptions } from './accountSelection';
import { accountTree, entriesOfNode, findNode, runningYear } from './accountTree';
import { kontenplanChart } from './kontenplanChart';
import {
  ALL_ACCOUNTS,
  IST_HASH,
  IstPage,
  MIXED_SELECTION,
  NO_ENTRIES,
  NO_ENTRIES_IN_PERIOD,
  SHOW_THIS_YEAR,
  noEntryText,
  periodOfHash,
  showYearLabel,
} from './IstPage';

stubChartSize();

const demo = demoHousehold();
const demoData = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const demoTree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });

const heading = () => screen.getByRole('heading', { level: 2, name: /^(?!Saldo in|Betrag in|Kein Diagramm)/ });
/** The buttons of the filter row. A column title is a button too, so the role alone is not enough. */
const filterButtons = () => [...document.querySelectorAll<HTMLButtonElement>('button.euiFilterButton')];
const filterName = (button: HTMLButtonElement) => button.querySelector('.euiFilterButton__text')?.textContent;
const filterButton = () => filterButtons().find((button) => filterName(button) === 'Konto')!;
/** The option of the list with this path. EUI adds the token and a hint for a screen reader to its name. */
const option = (name: string) => within(screen.getByRole('listbox', { name: 'Konto' })).getByText(name, { exact: true }).closest('li')!;
const entryRows = () => [...document.querySelectorAll('table tbody tr')].filter((row) => row.querySelectorAll('td').length > 1);

/** The page follows the hash, as inside the app. */
function Routed() {
  const hash = window.location.hash;
  return <IstPage subPath={hash.slice(IST_HASH.length) || undefined} />;
}

let removeListener = () => {};

async function renderPage(hash = IST_HASH, data: ReportData | 'pending' = demoData()) {
  window.location.hash = hash;
  const source = reportSource(data);
  const ui = () => (
    <BookDataProvider source={source}>
      <EuiPageTemplate>
        <Routed />
      </EuiPageTemplate>
    </BookDataProvider>
  );
  const view = renderWithEui(ui());
  // `withEui`: the page keeps its elements and its German texts after a change of the hash.
  const onHashChange = () => view.rerender(withEui(ui()));
  window.addEventListener('hashchange', onHashChange);
  removeListener = () => window.removeEventListener('hashchange', onHashChange);
  // "pending": wait until the page asks for the data that never comes.
  if (data === 'pending') await waitFor(() => expect(source.calls.reportBook).toBe(1));
  else await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  return view;
}

/** Changes the address, as a link does. The page follows it. Wait for the new content after it. */
const goTo = async (hash: string) => {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await waitFor(() => expect(window.location.hash).toBe(hash));
};

// EUI adds hidden marks for a copy of the table ("↦" after a cell, "↵" after a row).
const textOf = (element: Element) => (element.textContent ?? '').replace(/[↦↵]/g, '');
/** The text "Saldo: …" or "Summe: …" beside the heading of the entries. */
const selectedAmount = () => document.querySelector('[data-test-subj="istAmount"]')?.textContent;
/** The texts of the column "Betrag" of the entries. */
const amountsOf = () => entryRows().map((row) => textOf([...row.querySelectorAll('td')].at(-1)!));
const periodButton = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });
/** The chart with this title, or `null`. */
const chartOf = (title: string) => {
  const chartTitle = screen.queryByRole('heading', { name: title });
  return chartTitle ? document.querySelector(`[aria-labelledby="${chartTitle.id}"]`) : null;
};
/** `true` when `first` stands before `second` on the page. */
const isBefore = (first: Element, second: Element) => Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);
/** The entries of the demo book that the list shows for an account: each type but `open` and `close`. */
const listedEntries = (account: string) =>
  demo.entries.filter((entry) => entry.type !== 'open' && entry.type !== 'close' && entry.postings.some((posting) => isAccountOrBelow(posting.account, account)));
const countLine = (total: number) => screen.getByText(new RegExp(`von ${total.toLocaleString('de-DE')} Einträgen$`));

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  removeListener();
  removeListener = () => {};
});

// accountSelection.test.ts checks the functions that read and write the parameter `konto`.
describe('IstPage helpers (spec #459, D7)', () => {
  describe('noEntryText: the description of the two empty states of the entries (ST-2, D11, V-5)', () => {
    const node = (id: string) => findNode(demoTree, id)!;
    const period = { from: '2020-01', to: '2020-12' };

    it('names the book without a selected row', () => {
      expect(noEntryText([], period)).toBe('Das Haushaltsbuch hat für Jänner–Dezember 2020 keinen Eintrag.');
      expect(noEntryText([])).toBe('Das Haushaltsbuch hat keinen Eintrag.');
    });

    it('names one selected row with its short name', () => {
      expect(noEntryText([node('Assets:Bank:Giro')], period)).toBe('Giro hat für Jänner–Dezember 2020 keinen Eintrag.');
      expect(noEntryText([node('Expenses:Wohnen')])).toBe('Wohnen hat keinen Eintrag.');
    });

    it('names more selected rows with their number and a verb in the plural', () => {
      const accounts = [node('Assets:Bank:Giro'), node('Assets:Sparkonto'), node('Assets:Depot')];
      const categories = [node('Expenses:Wohnen'), node('Expenses:Auto')];
      expect(noEntryText(accounts, period)).toBe('Die 3 ausgewählten Konten haben für Jänner–Dezember 2020 keinen Eintrag.');
      expect(noEntryText(categories)).toBe('Die 2 ausgewählten Kategorien haben keinen Eintrag.');
      expect(noEntryText([accounts[0], categories[0]], { from: '2026-07', to: '2026-07' })).toBe(
        'Die 2 ausgewählten Konten und Kategorien haben für Juli 2026 keinen Eintrag.',
      );
    });
  });

  it('reads the period of the hash', () => {
    expect(periodOfHash('?von=2026-07&bis=2026-12&konto=Assets:Depot', '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
    expect(periodOfHash('?konto=Assets:Depot', '2026-12')).toBeUndefined();
    // Moved from the page "Kontenplan" (PG-3, ticket #173): a period after the last month is not correct.
    expect(periodOfHash('?von=2026-07&bis=2026-12&q=miete', '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
    expect(periodOfHash('?von=2026-07&bis=2027-01', '2026-12')).toBeUndefined();
    expect(periodOfHash(undefined, '2026-12')).toBeUndefined();
  });
});

describe('Page "Ist" (#konten/ist, spec #459)', { timeout: 30000 }, () => {
  it('shows the title, the chart of the accounts, "Alle Konten" and the entries of the period', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Ist' })).toBeInTheDocument();
    expect(screen.getByText(/^Saldo in € am Monatsende nach Konto, Jänner–Dezember 2026/)).toBeInTheDocument();
    expect(heading()).toHaveTextContent(ALL_ACCOUNTS);
    expect(entryRows().length).toBeGreaterThan(0);
    expect(screen.queryByRole('treegrid')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: SHOW_ALL_ACCOUNTS })).not.toBeInTheDocument();
  });

  it('has one button "Konto" as the first filter: the filter of the page, not the menu filter of the column (D5, D7)', async () => {
    await renderPage();
    // The date button is a filter button too. It stands before the filter row.
    expect(filterButtons().map(filterName)).toEqual(['Datum', 'Konto', 'Art', 'Status']);
    // D7: also a selection with few accounts gets no menu filter "Konto" of the column.
    window.location.hash = '#konten/ist?konto=Expenses:Wohnen';
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => expect(heading()).toHaveTextContent('Wohnen'));
    await waitFor(() => expect(filterButtons().map(filterName)).toEqual(['Datum', 'Konto', 'Art', 'Status']));
  });

  it('shows the list with the groups, the paths, the badge of a closed account and the action', async () => {
    await renderPage();
    await userEvent.click(filterButton());
    const list = await screen.findByRole('listbox', { name: 'Konto' });
    expect(within(list).getByText('Konten')).toBeInTheDocument();
    expect(option('Bank › Giro')).toBeInTheDocument();
    const closed = demo.accounts.find((account) => account.close !== null)!;
    const closedLabel = findNode(demoTree, closed.account)!.name;
    const closedPath = accountOptions(demoTree).find((row) => row.node?.id === closed.account)!.label;
    expect(closedPath.endsWith(closedLabel)).toBe(true);
    expect(within(option(closedPath)).getByText('Geschlossen')).toBeInTheDocument();
    expect(within(option('Bank › Giro')).queryByText('Geschlossen')).not.toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Konten und Kategorien durchsuchen' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SHOW_ALL_ACCOUNTS })).toBeDisabled();
    // Escape closes the popover and gives the focus back to the button (PG-12).
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'Konto' })).not.toBeInTheDocument());
    expect(filterButton()).toHaveFocus();
  });

  /**
   * Clicks an option of the filter. The helper opens the popover when it is closed. After a click
   * on an option, the popover stays open (D5): the next call clicks the option directly.
   */
  const select = async (name: string) => {
    if (screen.queryByRole('listbox', { name: 'Konto' }) === null) await userEvent.click(filterButton());
    await screen.findByRole('listbox', { name: 'Konto' });
    fireEvent.click(option(name));
  };

  it('selects rows with a click: the address, the heading and the chart follow (D5, D6)', async () => {
    await renderPage();
    await select('Sparkonto');
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Assets:Sparkonto'));
    await waitFor(() => expect(heading()).toHaveTextContent('Sparkonto'));
    expect(document.querySelector('[data-test-subj="istAmount"]')?.textContent).toBe(`Saldo: ${formatAmount(findNode(demoTree, 'Assets:Sparkonto')!.amount!)}`);
    expect(screen.getByText(/^Saldo in € am Monatsende, Sparkonto, /)).toBeInTheDocument();
    await select('Bank › Giro');
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Assets:Sparkonto,Assets:Bank:Giro'));
    await waitFor(() => expect(heading()).toHaveTextContent('2 Konten'));
    expect(document.querySelector('[data-test-subj="istSelectionNames"]')).toHaveTextContent('Sparkonto, Giro');
    expect(screen.getByText(/^Saldo in € am Monatsende nach Konto, /)).toBeInTheDocument();
    // D6: the parent replaces the row below it.
    await select('Bank');
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Assets:Sparkonto,Assets:Bank'));
  });

  it('keeps the popover open when a click moves the filter between the list and an empty state (D5)', async () => {
    await renderPage();
    await userEvent.click(filterButton());
    await screen.findByRole('listbox', { name: 'Konto' });
    // "Kreditkarte" has its newest entry in 2025: the list goes away, and the empty state of the period shows.
    fireEvent.click(option('Kreditkarte'));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Liabilities:Kreditkarte'));
    expect(await screen.findByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Konto' })).toBeInTheDocument();
    expect(filterButton()).toHaveAttribute('aria-expanded', 'true');
    expect(option('Kreditkarte')).toHaveAttribute('aria-checked', 'true');
    // A second row, without a click on the button: the list shows again, and the popover is still open.
    fireEvent.click(option('Sparkonto'));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Liabilities:Kreditkarte,Assets:Sparkonto'));
    await waitFor(() => expect(entryRows().length).toBeGreaterThan(0));
    expect(screen.queryByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).not.toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Konto' })).toBeInTheDocument();
    expect(filterButton()).toHaveAttribute('aria-expanded', 'true');
    // Escape closes the popover at its new place.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox', { name: 'Konto' })).not.toBeInTheDocument());
  });

  it('shows a selected parent alone when the address also has a row below it (D6)', async () => {
    await renderPage('#konten/ist?konto=Assets:Bank,Assets:Bank:Giro');
    expect(heading()).toHaveTextContent('Bank');
    expect(document.querySelector('[data-test-subj="istSelectionNames"]')).toBeNull();
    await userEvent.click(filterButton());
    const list = await screen.findByRole('listbox', { name: 'Konto' });
    const checked = within(list).getAllByRole('option').filter((row) => row.getAttribute('aria-checked') === 'true');
    expect(checked).toHaveLength(1);
    expect(checked[0]).toBe(option('Bank'));
  });

  it('reads the selection, the period and the search from the address, and ignores an unknown name and a group (D7)', async () => {
    await renderPage('#konten/ist?von=2026-07&bis=2026-12&q=art%3Abuchung&konto=Assets:Bank:Giro,Assets:Nichts,Konten');
    expect(heading()).toHaveTextContent('Giro');
    expect(screen.getByText(/^Saldo in € am Monatsende, Giro, Juli–Dezember 2026/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Einträge durchsuchen' })).toHaveValue('art:buchung');
    expect(document.body.textContent).not.toContain('Assets:Nichts');
  });

  it('keeps the period and the search when the selection changes, and removes the selection with the link (PG-3, FL-9)', async () => {
    await renderPage('#konten/ist?von=2026-07&bis=2026-12&q=art%3Abuchung&konto=Assets:Bank:Giro');
    await userEvent.click(screen.getByRole('link', { name: SHOW_ALL_ACCOUNTS }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-07&bis=2026-12&q=art%3Abuchung'));
    expect(heading()).toHaveTextContent(ALL_ACCOUNTS);
  });

  it('does not change the account filter with "Filter zurücksetzen" (D7)', async () => {
    await renderPage('#konten/ist?q=art%3Abuchung&konto=Assets:Bank:Giro');
    await userEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?konto=Assets:Bank:Giro'));
    expect(heading()).toHaveTextContent('Giro');
  });

  it('shows a text at the place of the chart for accounts and categories together (D10)', async () => {
    await renderPage('#konten/ist?konto=Assets:Bank:Giro,Expenses:Wohnen');
    expect(screen.getByRole('heading', { name: MIXED_SELECTION.title })).toBeInTheDocument();
    expect(heading()).toHaveTextContent('2 Konten und Kategorien');
    expect(screen.queryByText(/^Saldo in € am Monatsende/)).not.toBeInTheDocument();
  });

  it('shows one line for each selected category (D10)', async () => {
    await renderPage('#konten/ist?konto=Expenses:Wohnen,Expenses:Auto');
    expect(screen.getByText(/^Betrag in € je Monat nach Kategorie, /)).toBeInTheDocument();
    expect(heading()).toHaveTextContent('2 Kategorien');
  });

  it('shows the empty state of a period with the filter and the action for the year of the newest entry (D11)', async () => {
    // "Kreditkarte" has its newest entry in 2025: the running year 2026 has none.
    await renderPage('#konten/ist?konto=Liabilities:Kreditkarte');
    expect(screen.getByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).toBeInTheDocument();
    expect(filterButton()).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: showYearLabel('2025') }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2025-01&bis=2025-12&konto=Liabilities:Kreditkarte'));
    expect(entryRows().length).toBeGreaterThan(0);
  });
});

// Spec #459, "Testing Decisions": these tests were tests of the page "Kontenplan". They moved here
// with their behaviour. A selected row is the parameter `konto` of the address.
describe('Page "Ist": period and chart (ticket #173)', { timeout: 30000 }, () => {
  /** The demo book with "Depot" without a known balance in each month: "FONDS" has no price. */
  const withoutDepotPrices = (): ReportData => {
    const book = demoHousehold();
    const accounts = book.accounts.map((item) =>
      item.account === 'Assets:Depot' ? { ...item, monthEnds: item.monthEnds.map((end) => ({ ...end, balance: null })) } : item,
    );
    return { books: [{ ...book, accounts }], isDemo: true };
  };

  it('starts with "Dieses Jahr" and shows the chart of the accounts above the entries', async () => {
    await renderPage();
    expect(periodButton()).toHaveAccessibleName('Zeitraum auswählen, Jänner–Dezember 2026');
    const expected = kontenplanChart({ tree: demoTree, entries: demo.entries, period: runningYear(demo.today), today: demo.today }).chart!;
    expect(expected.title).toMatch(/^Saldo in € am Monatsende nach Konto, Jänner–Dezember 2026/);
    const chart = chartOf(expected.title);
    expect(chart).toHaveAccessibleName(expected.title);
    expect(chart).toHaveAccessibleDescription(expected.description);
    // B-3, D-27: the chart is at the top, above the heading of the entries and the entries.
    expect(isBefore(chart!, heading())).toBe(true);
    expect(isBefore(heading(), document.querySelector('table')!)).toBe(true);
  });

  it('applies the period of the hash to the sum of a category, to the entries and to the chart, not to a balance (F-11)', async () => {
    const period = { from: '2026-07', to: '2026-12' };
    await renderPage('#konten/ist?von=2026-07&bis=2026-12&konto=Expenses');
    expect(heading()).toHaveTextContent('Ausgaben');
    expect(periodButton()).toHaveAccessibleName('Zeitraum auswählen, Juli–Dezember 2026');
    const half = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today, period });
    const expenses = findNode(half, 'Expenses')!;
    expect(expenses.amount).not.toBe(findNode(demoTree, 'Expenses')!.amount);
    expect(selectedAmount()).toBe(`Summe: ${formatAmount(expenses.amount!)}`);
    const shown = entriesOfPeriod(entriesOfNode(demo.entries, expenses), period.from, period.to);
    expect(countLine(shown.length)).toBeInTheDocument();
    // "Ausgaben" has more than 5 categories: the 5 largest, and the title says so (D-7).
    const title = 'Betrag in € je Monat nach Kategorie, Juli–Dezember 2026: die 5 größten Kategorien';
    expect(chartOf(title)).not.toBeNull();
    expect(within(screen.getByRole('list', { name: 'Legende' })).getAllByRole('listitem')).toHaveLength(5);
    // The link keeps the period (PG-3).
    expect(screen.getByRole('link', { name: SHOW_ALL_ACCOUNTS })).toHaveAttribute('href', '#konten/ist?von=2026-07&bis=2026-12');
    // The balance of an account is the balance of the last booked day, in each period.
    await goTo('#konten/ist?von=2026-07&bis=2026-12&konto=Assets:Bank:Giro');
    await waitFor(() => expect(heading()).toHaveTextContent('Giro'));
    expect(selectedAmount()).toBe(`Saldo: ${formatAmount(findNode(demoTree, 'Assets:Bank:Giro')!.amount!)}`);
    expect(selectedAmount()).toBe(`Saldo: ${formatAmount(findNode(half, 'Assets:Bank:Giro')!.amount!)}`);
  });

  it('shows one line for an account, and keeps the selection when the user selects a period', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/ist?konto=Assets:Bank:Giro');
    expect(chartOf('Saldo in € am Monatsende, Giro, Jänner–Dezember 2026')).not.toBeNull();
    await user.click(periodButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-11&bis=2026-11&konto=Assets:Bank:Giro'));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
    await waitFor(() => expect(periodButton()).toHaveAccessibleName('Zeitraum auswählen, November 2026'));
    expect(heading()).toHaveTextContent('Giro');
    // A period of 1 month has no chart (C-3).
    expect(screen.queryByRole('heading', { name: /^Saldo in € am Monatsende/ })).toBeNull();
  });

  it('shows a line for the securities and a line for the cash account of a selected broker (spec #456, variant A)', async () => {
    await renderPage('#konten/ist?konto=Assets:Broker');
    expect(heading()).toHaveTextContent('Broker');
    const chart = chartOf('Saldo in € am Monatsende nach Konto, Jänner–Dezember 2026');
    const account = (name: string) => demo.accounts.find((item) => item.account === `Assets:Broker:${name}`)!;
    // D-33: the description names the last balance of each line. It is the value of the column
    // "Saldo" of the page "Kontenplan" (KontenplanPage.test.tsx).
    expect(chart).toHaveAccessibleDescription(
      `Saldo am Monatsende, Jänner–Dezember 2026. Saldo am Ende des Zeitraums: Wertpapiere ${formatWholeAmount(account('Wertpapiere').balance!)}, Verrechnungskonto ${formatWholeAmount(account('Verrechnungskonto').balance!)}.`,
    );
    expect(within(screen.getByRole('list', { name: 'Legende' })).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Wertpapiere', 'Verrechnungskonto']);
    // The line "Saldo" beside the heading has the total of the selected row.
    expect(selectedAmount()).toBe(`Saldo: ${formatAmount(findNode(demoTree, 'Assets:Broker')!.amount!)}`);
  });

  const WITHOUT_LINE = 'Ohne Linie: Depot, weil für einen Monat des Zeitraums ein Kurs fehlt.';
  const chartNote = () => document.querySelector('[data-test-subj="timeChartNote"]')?.textContent ?? '';

  it('names "Depot" below the chart and in its description in a period with a month without a price (D6, D-33)', async () => {
    // Dezember 2025 is the month before the first price of "Depot".
    await renderPage('#konten/ist?von=2025-12&bis=2026-06');
    const chart = chartOf('Saldo in € am Monatsende nach Konto, Dezember 2025–Juni 2026');
    expect(chart).not.toBeNull();
    expect(chartNote()).toBe(WITHOUT_LINE);
    expect(chart).toHaveAccessibleDescription(expect.stringContaining(WITHOUT_LINE));
    expect(within(screen.getByRole('list', { name: 'Legende' })).queryByText('Depot')).toBeNull();
    // H-35: a text line has 2 sentences at maximum, also with the sentence of the running month.
    await goTo('#konten/ist?von=2025-12&bis=2026-12');
    await waitFor(() => expect(chartNote()).toBe(`${WITHOUT_LINE} Dezember 2026 zeigt den Saldo am 07.12.2026.`));
    expect(sentenceCount(chartNote())).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
    // "Dieses Jahr" has a price for each month: no such sentence.
    await goTo(IST_HASH);
    await waitFor(() => expect(chartNote()).toBe('Dezember 2026 zeigt den Saldo am 07.12.2026.'));
    expect(chartOf('Saldo in € am Monatsende nach Konto, Jänner–Dezember 2026: die 5 größten Konten')).toHaveAccessibleDescription(
      expect.not.stringContaining('Ohne Linie'),
    );
  });

  it('shows the empty state at the place of the chart for "Depot" in a period with a month without a price (D5, ST-1)', async () => {
    await renderPage('#konten/ist?von=2025-12&bis=2026-06&konto=Assets:Depot');
    expect(heading()).toHaveTextContent('Depot');
    expect(screen.queryByRole('heading', { name: /^Saldo in € am Monatsende/ })).toBeNull();
    const title = screen.getByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum', level: 2 });
    expect(screen.getByText(`${WITHOUT_LINE} Trag den fehlenden Kurs im Chat nach, oder wähl einen anderen Zeitraum.`)).toBeInTheDocument();
    // The empty state is at the place of the chart: above the heading of the entries.
    expect(isBefore(title, heading())).toBe(true);
    // ST-2, FL-8: the action selects the running year.
    // "Dieses Jahr" has a price for each month: the line shows, and the empty state does not.
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: SHOW_THIS_YEAR }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-01&bis=2026-12&konto=Assets:Depot'));
    expect(await screen.findByRole('heading', { name: 'Saldo in € am Monatsende, Depot, Jänner–Dezember 2026' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum' })).toBeNull();
  });

  it('shows the empty state of the chart without "Dieses Jahr anzeigen" when the hash has no period', async () => {
    // "FONDS" has no price in the running year: the default period has an unknown month.
    await renderPage('#konten/ist?konto=Assets:Depot', withoutDepotPrices());
    expect(await screen.findByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: SHOW_THIS_YEAR })).toBeNull();
  });

  it('shows one button "Dieses Jahr anzeigen" when the chart and the entries both have an empty state (S-9)', async () => {
    // "Sparkonto" has no known balance, and its bookings are all in the running year 2026.
    const book = demoHousehold();
    const accounts = book.accounts.map((item) => (item.account === 'Assets:Sparkonto' ? { ...item, monthEnds: [{ ...item.monthEnds[0], month: '2025-01', balance: null }] } : item));
    await renderPage('#konten/ist?von=2025-03&bis=2025-06&konto=Assets:Sparkonto', { books: [{ ...book, accounts }], isDemo: true });
    expect(await screen.findByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: SHOW_THIS_YEAR })).toHaveLength(1);
  });

  it('shows one action when both have an empty state and the newest entry is in another year (S-9, D11)', async () => {
    // "Depot" has its only entries in Dezember 2025: the period has no entry and an unknown month.
    await renderPage('#konten/ist?von=2026-03&bis=2026-06&konto=Assets:Depot', withoutDepotPrices());
    expect(await screen.findByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).toBeInTheDocument();
    // D11: the action of the entries shows the year of the newest entry. The chart adds no second action.
    expect(screen.getAllByRole('button', { name: / anzeigen$/ }).map((button) => button.textContent)).toEqual([showYearLabel('2025')]);
  });

  it('shows no chart and no empty state of the chart for a selection without data in the period and without an unknown month', async () => {
    const book = demoHousehold();
    const empty = { ...book, accounts: [...book.accounts, { account: 'Assets:Bargeld', type: 'assets' as const, open: '2026-01-01', close: null, balance: 0, units: [], monthEnds: [] }] };
    await renderPage('#konten/ist?konto=Assets:Bargeld', { books: [empty], isDemo: true });
    expect(heading()).toHaveTextContent('Bargeld');
    expect(screen.queryByRole('heading', { name: /^Saldo in € am Monatsende/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Kein Diagramm für diesen Zeitraum' })).toBeNull();
  });

  it('shows the empty state with "Dieses Jahr anzeigen" for a period without entries (ST-2, FL-8)', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/ist?von=2020-01&bis=2020-12&konto=Assets:Bank:Giro');
    expect(await screen.findByRole('heading', { name: NO_ENTRIES_IN_PERIOD })).toBeInTheDocument();
    expect(screen.getByText('Giro hat für Jänner–Dezember 2020 keinen Eintrag.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Zeitraum auswählen, / })).toHaveLength(1);
    // The newest entry of "Giro" is in the running year.
    await user.click(screen.getByRole('button', { name: SHOW_THIS_YEAR }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-01&bis=2026-12&konto=Assets:Bank:Giro'));
  });

  it('keeps the period when the user searches, and the search when the user selects a period (PG-3)', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/ist?von=2026-07&bis=2026-12&konto=Assets:Bank:Giro');
    await user.type(screen.getByRole('combobox', { name: 'Einträge durchsuchen' }), 'miete');
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-07&bis=2026-12&konto=Assets:Bank:Giro&q=miete'));
    await user.click(periodButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/ist?von=2026-11&bis=2026-11&q=miete&konto=Assets:Bank:Giro'));
  });
});

describe('Page "Ist": the entries of a selected row (spec #133, moved from "Kontenplan")', { timeout: 30000 }, () => {
  const ofThisYear = (entries: typeof demo.entries) => entriesOfPeriod(entries, '2026-01', '2026-12');

  it('shows the entries of an account, "Saldo: …" and the signs of its amounts (F-3)', async () => {
    await renderPage('#konten/ist?konto=Assets:Bank:Giro');
    expect(heading()).toHaveTextContent('Giro');
    const giro = demo.accounts.find((account) => account.account === 'Assets:Bank:Giro')!;
    expect(selectedAmount()).toBe(`Saldo: ${formatAmount(giro.balance!)}`);
    expect(screen.getByRole('link', { name: SHOW_ALL_ACCOUNTS })).toHaveAttribute('href', IST_HASH);
    const own = ofThisYear(demo.entries.filter((entry) => entry.type !== 'open' && entry.type !== 'close' && entry.postings.some((posting) => posting.account === 'Assets:Bank:Giro')));
    expect(countLine(own.length)).toBeInTheDocument();
    // F-3: an outflow of the account has "−", an inflow has no sign.
    const amounts = amountsOf().filter((text) => text !== '');
    expect(amounts.some((text) => text.startsWith(MINUS))).toBe(true);
    expect(amounts.some((text) => !text.startsWith(MINUS))).toBe(true);
  });

  it('shows the entries of each account below a selected parent', async () => {
    await renderPage('#konten/ist?konto=Expenses:Wohnen');
    expect(heading()).toHaveTextContent('Wohnen');
    const below = ofThisYear(listedEntries('Expenses:Wohnen'));
    const rent = below.filter((entry) => entry.postings.some((posting) => posting.account === 'Expenses:Wohnen:Miete'));
    expect(below.length).toBeGreaterThan(rent.length);
    expect(countLine(below.length)).toBeInTheDocument();
  });

  it('shows positive amounts and "Summe: …" for a category of expenses (F-3)', async () => {
    await renderPage('#konten/ist?konto=Expenses:Lebensmittel');
    expect(heading()).toHaveTextContent('Lebensmittel');
    expect(selectedAmount()).toBe(`Summe: ${formatAmount(findNode(demoTree, 'Expenses:Lebensmittel')!.amount!)}`);
    const amounts = amountsOf().filter((text) => text !== '');
    expect(amounts.length).toBeGreaterThan(0);
    expect(amounts.every((text) => !text.startsWith(MINUS))).toBe(true);
  });

  it('ignores the group "Kategorien" in the address: "Alle Konten" without a sum (D7)', async () => {
    await renderPage('#konten/ist?konto=Kategorien');
    expect(heading()).toHaveTextContent(ALL_ACCOUNTS);
    expect(selectedAmount()).toBeUndefined();
    expect(screen.queryByRole('link', { name: SHOW_ALL_ACCOUNTS })).toBeNull();
  });

  it('shows "Keine Einträge" with the filter and the action "Alle Konten anzeigen" for an account without entries (D11)', async () => {
    const book = demoHousehold();
    const empty = { ...book, accounts: [...book.accounts, { account: 'Assets:Bargeld', type: 'assets' as const, open: '2026-01-01', close: null, balance: 0, units: [], monthEnds: [] }] };
    await renderPage('#konten/ist?von=2026-07&bis=2026-12&konto=Assets:Bargeld', { books: [empty], isDemo: true });
    expect(heading()).toHaveTextContent('Bargeld');
    expect(screen.getByRole('heading', { name: NO_ENTRIES, level: 3 })).toBeInTheDocument();
    // The description names the selection.
    expect(screen.getByText('Bargeld hat keinen Eintrag.')).toBeInTheDocument();
    expect(filterButton()).toBeInTheDocument();
    // The link beside the heading and the action of the empty state. Both keep the period.
    const actions = screen.getAllByRole('link', { name: SHOW_ALL_ACCOUNTS });
    expect(actions.map((action) => action.getAttribute('href'))).toEqual(['#konten/ist?von=2026-07&bis=2026-12', '#konten/ist?von=2026-07&bis=2026-12']);
    expect(actions[1].closest('.euiEmptyPrompt')).not.toBeNull();
    expect(screen.queryByRole('button', { name: / anzeigen$/ })).toBeNull();
  });

  it('shows the empty state of the list for a book without an entry and without a selection (D11)', async () => {
    await renderPage(IST_HASH, { books: [{ ...demoHousehold(), entries: [] }], isDemo: true });
    expect(screen.getByRole('heading', { name: ALL_ACCOUNTS, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Noch keine Einträge' })).toBeInTheDocument();
    expect(screen.getByText(/im Chat/)).toBeInTheDocument();
  });

  it('shows "Keine Einträge gefunden" when the search finds no entry', async () => {
    await renderPage('#konten/ist?q=xyzxyz&konto=Assets:Bank:Giro');
    expect(await screen.findByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
  });

  it('opens an entry in the details', async () => {
    await renderPage('#konten/ist?konto=Assets:Bank:Giro');
    const [first] = entryRows();
    fireEvent.click(first.querySelector('a, button')!);
    await waitFor(() => expect(document.querySelector('.euiFlyout')).not.toBeNull());
  });

  it('shows a skeleton with a label for the entries while the data load (ST-4)', async () => {
    await renderPage(IST_HASH, 'pending');
    expect(screen.getByRole('heading', { name: 'Ist', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Einträge werden geladen')).toBeInTheDocument();
  });
});
