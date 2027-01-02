import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { BookDataProvider } from '../data/BookData';
import { formatAmount } from '../format';
import type { ReportData } from '../report/types';
import { reportSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';
import { SHOW_ALL_ACCOUNTS } from './AccountFilter';
import { accountOptions } from './accountSelection';
import { accountTree, findNode } from './accountTree';
import {
  ALL_ACCOUNTS,
  IST_HASH,
  IstPage,
  MIXED_SELECTION,
  NO_ENTRIES_IN_PERIOD,
  accountsOfHash,
  istHash,
  periodOfHash,
  showYearLabel,
  withAccounts,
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

async function renderPage(hash = IST_HASH, data: ReportData = demoData()) {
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
  const onHashChange = () => view.rerender(ui());
  window.addEventListener('hashchange', onHashChange);
  removeListener = () => window.removeEventListener('hashchange', onHashChange);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  return view;
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  removeListener();
  removeListener = () => {};
});

describe('IstPage helpers (spec #459, D7)', () => {
  it('reads the accounts of the hash', () => {
    expect(accountsOfHash('?konto=Assets:Bank:Giro,Expenses:Wohnen&q=miete')).toEqual(['Assets:Bank:Giro', 'Expenses:Wohnen']);
    expect(accountsOfHash('?konto=Assets%3ABank%3AGiro')).toEqual(['Assets:Bank:Giro']);
    expect(accountsOfHash('?q=miete')).toEqual([]);
    expect(accountsOfHash(undefined)).toEqual([]);
  });

  it('writes the accounts as the last parameter, readable, and keeps each other parameter', () => {
    expect(withAccounts('#konten/ist', ['Assets:Bank:Giro'])).toBe('#konten/ist?konto=Assets:Bank:Giro');
    expect(withAccounts('#konten/ist?von=2026-07&bis=2026-12&q=miete', ['Assets:Bank:Giro', 'Expenses:Wohnen'])).toBe(
      '#konten/ist?von=2026-07&bis=2026-12&q=miete&konto=Assets:Bank:Giro,Expenses:Wohnen',
    );
    expect(withAccounts('#konten/ist?konto=Assets:Depot&q=miete', [])).toBe('#konten/ist?q=miete');
    expect(istHash('Assets:Depot')).toBe('#konten/ist?konto=Assets:Depot');
    expect(istHash()).toBe('#konten/ist');
  });

  it('reads the period of the hash', () => {
    expect(periodOfHash('?von=2026-07&bis=2026-12&konto=Assets:Depot', '2026-12')).toEqual({ from: '2026-07', to: '2026-12' });
    expect(periodOfHash('?konto=Assets:Depot', '2026-12')).toBeUndefined();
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
  });

  it('shows the list with the groups, the paths, the badge of a closed account and the action', async () => {
    await renderPage();
    await userEvent.click(filterButton());
    const list = await screen.findByRole('listbox', { name: 'Konto' });
    expect(within(list).getByText('Konten')).toBeInTheDocument();
    expect(option('Bank › Giro')).toBeInTheDocument();
    const closed = demo.accounts.find((account) => account.close !== null)!;
    const closedLabel = findNode(demoTree, closed.account)!.name;
    const closedPath = accountOptions(demoTree).find((row) => row.id === closed.account)!.label;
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
   * Clicks an option of the filter. In a test run, the data of the book can load again after a
   * change of the address, which shows the list again with a closed popover. So the helper opens
   * the popover when it is closed. AccountFilter.test.tsx checks that the popover stays open.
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
