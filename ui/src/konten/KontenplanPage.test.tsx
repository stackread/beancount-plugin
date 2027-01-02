import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { CLOSE_DETAILS_LABEL } from '../detail/DetailFlyout';
import { formatAmount, formatCount, formatDate, NBSP } from '../format';
import { BookDataProvider } from '../data/BookData';
import { NOTE_MAX_SENTENCES, sentenceCount } from '../help/noteText';
import { TERMS, tooltipText } from '../help/terms';
import { isAccountOrBelow } from '../report/entries';
import type { ReportData } from '../report/types';
import { reportSource } from '../test/fakeSource';
import { renderWithEui, withEui } from '../test/renderWithEui';
import { matchingTree, treeSearchItems } from '../tree/treeSearch';
import type { TreeTableRow } from '../tree/TreeTable';
import { LAST_BOOKINGS, NO_BOOKINGS, NO_BOOKINGS_CATEGORY,SHOW_ALL_ENTRIES, bookingsTitle, entriesHash } from './AccountDetails';
import { statsOfTree } from './accountStats';
import { accountTree, findNode, shownTree } from './accountTree';
import {
  KONTENPLAN_COLUMNS,
  KONTENPLAN_HASH,
  KontenplanPage,
  explanationText,
  kontenplanHash,
  rowHash,
  selectedIdOf,
  treeRows,
} from './KontenplanPage';

const demo = demoHousehold();
const demoData = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const demoTree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });
/** The bookings of an account and of the accounts below it, in all years, the oldest first. */
const bookingsOf = (account: string) =>
  demo.entries.filter((entry) => entry.type === 'transaction' && entry.postings.some((posting) => isAccountOrBelow(posting.account, account)));

// EUI adds hidden marks for a copy of the table ("↦" after a cell, "↵" after a row).
const textOf = (element: Element) => (element.textContent ?? '').replace(/[↦↵]/g, '');
const tree = () => screen.getByRole('treegrid', { name: 'Kontenplan' });
const treeRow = (name: string) =>
  within(tree()).getByRole('rowheader', { name: new RegExp(`^(Vermögen|Schulden|Einnahmen|Ausgaben)? ?${name}( Geschlossen)?$`) }).closest('tr')!;
/** The cells of a row after the name: "Saldo", "Buchungen", "Erste Buchung", "Letzte Buchung". */
const cellsOf = (name: string) => [...treeRow(name).querySelectorAll('td')].map(textOf);
const names = () => [...tree().querySelectorAll('[data-tree-name]')].map((cell) => cell.textContent);
const count = () => document.querySelector('[data-test-subj="treeTableCount"] p')?.textContent;
const treeField = () => screen.getByRole('combobox', { name: 'Konten und Kategorien durchsuchen' });
const search = async (text: string) => {
  await userEvent.click(treeField());
  await userEvent.paste(text);
};
/** The details of the open row, or `null`. */
const flyout = () => document.querySelector<HTMLElement>('.euiFlyout');
const openFlyout = async (title: string) => {
  await waitFor(() => expect(flyout()).not.toBeNull());
  await waitFor(() => expect(within(flyout()!).getByRole('heading', { level: 2 })).toHaveTextContent(title));
  return flyout()!;
};
/** The value of a key fact or of a field of the details, by its title. */
const fact = (title: string) => [...flyout()!.querySelectorAll('dt')].find((term) => term.textContent === title)?.nextElementSibling?.textContent;
const bookingRows = () => [...flyout()!.querySelectorAll('table tbody tr')];

/** The page follows the hash, as inside the app. */
function Routed() {
  const hash = window.location.hash;
  const subPath = hash.startsWith(`${KONTENPLAN_HASH}/`) ? hash.slice(KONTENPLAN_HASH.length + 1) : hash.slice(KONTENPLAN_HASH.length) || undefined;
  return <KontenplanPage subPath={subPath} />;
}

async function renderPage(hash = KONTENPLAN_HASH, data: ReportData | 'pending' = demoData()) {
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
  // The page follows a change of the hash, as App does. `withEui`: the page keeps its elements
  // and its German texts.
  const onHashChange = () => view.rerender(withEui(ui()));
  window.addEventListener('hashchange', onHashChange);
  removeListener = () => window.removeEventListener('hashchange', onHashChange);
  // "pending": wait until the page asks for the data that never comes.
  if (data === 'pending') await waitFor(() => expect(source.calls.reportBook).toBe(1));
  else await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  return view;
}

let removeListener = () => {};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  removeListener();
  removeListener = () => {};
});

describe('KontenplanPage helpers', () => {
  it('keeps the account readable in the hash and reads it back', () => {
    expect(kontenplanHash('Assets:Bank:Giro')).toBe('#konten/kontenplan/Assets:Bank:Giro');
    expect(kontenplanHash()).toBe('#konten/kontenplan');
    expect(selectedIdOf('Assets:Bank:Giro?q=miete')).toBe('Assets:Bank:Giro');
    expect(selectedIdOf('Assets%3ABank%3AGiro')).toBe('Assets:Bank:Giro');
    expect(selectedIdOf('?q=miete')).toBeUndefined();
    expect(selectedIdOf('100%')).toBe('100%');
  });

  it('writes the text under the tree (F-11)', () => {
    expect(explanationText('2026-12-07')).toBe('Konten: Saldo am 07.12.2026, eine Zeile mit Unterkonten zeigt nur den Wert in Euro. Kategorien: Summe für Jänner–Dezember 2026.');
    expect(explanationText('2026-12-07', { from: '2026-07', to: '2026-12' })).toBe('Konten: Saldo am 07.12.2026, eine Zeile mit Unterkonten zeigt nur den Wert in Euro. Kategorien: Summe für Juli–Dezember 2026.');
    // H-35: a text line has 2 sentences at maximum.
    expect(sentenceCount(explanationText('2026-12-07'))).toBeLessThanOrEqual(NOTE_MAX_SENTENCES);
  });

  it('writes the address of a row without a period (PG-3, spec #459 D15)', () => {
    expect(rowHash('Assets:Bank:Giro')).toBe('#konten/kontenplan/Assets:Bank:Giro');
    expect(rowHash(undefined)).toBe('#konten/kontenplan');
  });

  it('keeps the search text of the tree in the links of the tree (spec #451)', () => {
    expect(rowHash('Assets:Bank:Giro', 'saldo>100')).toBe('#konten/kontenplan/Assets:Bank:Giro?baum=saldo%3E100');
    expect(rowHash(undefined, 'giro')).toBe('#konten/kontenplan?baum=giro');
  });
});

describe('Page "Kontenplan": search in the tree (spec #451, ticket #687)', { timeout: 30000 }, () => {
  const total = treeSearchItems(shownTree(demoTree, false)).length;

  it('has one search field: the search of the tree', async () => {
    await renderPage();
    expect(screen.getAllByRole('combobox', { name: /durchsuchen$/ })).toEqual([treeField()]);
    expect(screen.queryByRole('combobox', { name: 'Einträge durchsuchen' })).toBeNull();
  });

  it('writes the text into `baum` and shows the match with its parents and the full sums', async () => {
    await renderPage();
    const bank = textOf(treeRow('Bank'));
    await search('giro');
    expect(window.location.hash).toBe('#konten/kontenplan?baum=giro');
    expect(names()).toEqual(['Konten', 'Bank', 'Giro']);
    expect(count()).toBe(`1 von ${total} Konten und Kategorien`);
    expect(textOf(treeRow('Bank'))).toBe(bank);
  });

  it('reads `baum` from the address', async () => {
    await renderPage('#konten/kontenplan?baum=giro');
    expect(treeField()).toHaveValue('giro');
    expect(names()).toEqual(['Konten', 'Bank', 'Giro']);
  });

  it('keeps `baum` with a click on a row', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/kontenplan?baum=giro');
    const link = within(treeRow('Giro')).getByRole('link', { name: 'Giro' });
    expect(link).toHaveAttribute('href', '#konten/kontenplan/Assets:Bank:Giro?baum=giro');
    await user.click(link);
    await waitFor(() => expect(window.location.hash).toBe('#konten/kontenplan/Assets:Bank:Giro?baum=giro'));
    await openFlyout('Giro');
    expect(treeField()).toHaveValue('giro');
    expect(names()).toEqual(['Konten', 'Bank', 'Giro']);
  });

  it('keeps the details of the open account when the search does not find it', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Giro?baum=miete');
    await openFlyout('Giro');
    expect(names()).not.toContain('Giro');
    expect(bookingRows().length).toBeGreaterThan(0);
  });

  it('finds a closed account only with the switch on, also when it is open', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/kontenplan/Assets:Bank:Sparbuch?baum=sparbuch');
    expect(await screen.findByRole('heading', { name: 'Kein Konto gefunden' })).toBeInTheDocument();
    await openFlyout('Sparbuch');
    await user.click(screen.getByRole('switch', { name: 'Geschlossene Konten anzeigen' }));
    await waitFor(() => expect(names()).toEqual(['Konten', 'Bank', 'Sparbuch']));
    expect(count()).toBe(`1 von ${total + 1} Konten und Kategorien`);
  });

  it('shows "Kein Konto gefunden", and "Filter zurücksetzen" removes only `baum`', async () => {
    // An old link has `q`: the page ignores it and keeps it in the address.
    await renderPage('#konten/kontenplan?q=miete&baum=xyzxyz');
    const title = screen.getByRole('heading', { name: 'Kein Konto gefunden', level: 3 });
    await userEvent.click(within(title.closest<HTMLElement>('.euiEmptyPrompt')!).getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(window.location.hash).toBe('#konten/kontenplan?q=miete');
    expect(count()).toBe(`${total} Konten und Kategorien`);
  });
});

describe('Page "Kontenplan": the columns of the bookings as fields of the search (spec #459, D13, H-28)', { timeout: 30000 }, () => {
  // The rows of the tree with the numbers of the bookings, as the page gives them to the tree.
  const rows = treeRows(shownTree(demoTree, false), statsOfTree(demoTree, demo.entries));
  const items = treeSearchItems(rows);
  const flatNames = (list: readonly TreeTableRow[]): string[] => list.flatMap((row) => [row.name, ...flatNames(row.children ?? [])]);
  /** The ids of the rows that the test finds with its own computation from the entries of the demo book. */
  const idsWith = (test: (bookings: ReturnType<typeof bookingsOf>) => boolean) => items.filter((item) => test(bookingsOf(item.id))).map((item) => item.id);
  const expectMatches = async (text: string, ids: string[]) => {
    // The computation has a match and leaves a row out: the comparison tells something.
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.length).toBeLessThan(items.length);
    await renderPage();
    await search(text);
    expect(window.location.hash).toBe(`#konten/kontenplan?baum=${encodeURIComponent(text)}`);
    expect(count()).toBe(`${ids.length} von ${items.length} Konten und Kategorien`);
    // PT-17: a match shows with its parents and its children.
    expect(names()).toEqual(flatNames(matchingTree(rows, new Set(ids))));
  };

  it('reads `buchungen>10` as a number', async () => {
    const ids = idsWith((bookings) => bookings.length > 10);
    expect(ids).toContain('Assets:Bank:Giro');
    expect(ids).not.toContain('Assets:Depot');
    await expectMatches('buchungen>10', ids);
    expect(names()).not.toContain('Depot');
    expect(names()).not.toContain('Kreditkarte');
  });

  it('reads `letzte<2026` as a date: the newest booking is before 2026', async () => {
    const ids = idsWith((bookings) => bookings.length > 0 && bookings[bookings.length - 1].date < '2026-01-01');
    expect(ids).toEqual(['Assets:Depot', 'Liabilities:Kreditkarte']);
    await expectMatches('letzte<2026', ids);
  });

  it('reads `erste>=2026` as a date: the oldest booking is in 2026 or later', async () => {
    const ids = idsWith((bookings) => bookings.length > 0 && bookings[0].date >= '2026-01-01');
    expect(ids).toContain('Assets:Sparkonto');
    expect(ids).not.toContain('Assets:Bank:Giro');
    // A row without a booking has no date: the comparison does not find it.
    expect(ids).not.toContain('Expenses:Wohnen:Kueche');
    await expectMatches('erste>=2026', ids);
  });
});

describe('Help of the page "Kontenplan" (spec #450)', { timeout: 30000 }, () => {
  it('shows a help icon after "Saldo" with the definition of terms.ts (H-4, H-6)', async () => {
    const user = userEvent.setup();
    await renderPage();
    const icon = within(tree()).getByRole('button', { name: 'Erklärung zu Saldo' });
    expect(icon).toHaveAttribute('tabindex', '0');
    await user.hover(icon);
    const text = tooltipText(TERMS.balanceOfAccount);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
    // Spec #456, D7: the definition tells how securities and foreign currencies count.
    expect(text.startsWith('Saldo: ')).toBe(true);
    expect(text).toContain('Wertpapiere und Fremdwährungen zählen mit ihrem letzten Kurs.');
  });

  it('shows a help icon after "Buchungen" with one sentence: the bookings of all years (H-4, spec #459 D13)', async () => {
    const user = userEvent.setup();
    await renderPage();
    const icon = within(tree()).getByRole('button', { name: 'Erklärung zu Buchungen' });
    expect(icon.closest('th')).toHaveTextContent('Buchungen');
    expect(icon).toHaveAttribute('tabindex', '0');
    await user.hover(icon);
    // H-4b: the definition is an entry of src/help/terms.ts.
    const help = tooltipText(TERMS.bookingsOfAccount);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(help);
    // H-6: the sentence starts with the term. One sentence, and it names all years.
    expect(help.startsWith('Buchungen: ')).toBe(true);
    expect(help).toContain('in allen Jahren');
    expect(sentenceCount(help)).toBe(1);
    // The two date columns have no help.
    expect(within(tree()).queryByRole('button', { name: /^Erklärung zu (Erste|Letzte) Buchung$/ })).toBeNull();
  });

  it('names an account token with its type and gives it no `title` (A-2, H-4a)', async () => {
    await renderPage();
    expect(within(tree()).getAllByRole('img', { name: 'Vermögen' }).length).toBeGreaterThan(0);
    // The rows of the tree. EUI gives the text of a column title a `title` for a cut title.
    expect(tree().querySelector('tbody [title], tbody svg title')).toBeNull();
  });

  it('has no `title=` attribute in a source file of src/tree/ and src/konten/ (H-4a)', () => {
    const sources = import.meta.glob<string>(
      ['../tree/*.tsx', './*.tsx', '!../tree/*.test.tsx', '!./*.test.tsx'],
      { query: '?raw', import: 'default', eager: true },
    );
    const files = Object.entries(sources);
    expect(files.length).toBeGreaterThan(4);
    // A `title=` on an HTML element or on an icon is a tooltip of the browser. These EUI
    // components take `title` as a heading, not as a tooltip.
    const heading = /<(EuiEmptyPrompt|EuiPageTemplate\.EmptyPrompt|DetailFlyout|EuiCallOut|TimeChart)\b/;
    const findings = files.flatMap(([path, text]) =>
      text
        .split('\n')
        .map((line, index) => ({ line, index, previous: text.split('\n').slice(Math.max(0, index - 3), index + 1).join('\n') }))
        .filter(({ line, previous }) => /\btitle=/.test(line) && !heading.test(previous))
        .map(({ index }) => `${path}:${index + 1}`),
    );
    expect(findings).toEqual([]);
  });
});

describe('Page "Kontenplan" (#konten/kontenplan)', { timeout: 30000 }, () => {
  it('shows the tree with the two groups, the sum of "Konten" and no sum of "Kategorien"', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Alle Konten und Kategorien des Haushaltsbuchs mit ihrem Saldo und ihren Buchungen.')).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    const konten = textOf(treeRow('Konten'));
    expect(konten).toContain(formatAmount(findNode(demoTree, 'Konten')!.amount!));
    // Spec #452: a parent row shows only its value in euro; the account has its positions.
    expect(treeRow('Konten').querySelector('td')!.textContent).toBe(formatAmount(findNode(demoTree, 'Konten')!.amount!));
    expect([...treeRow('Depot').querySelectorAll('[data-tree-note]')].map((note) => note.textContent)).toEqual([
      `3,50${NBSP}AKTIEA,`,
      `40${NBSP}AKTIEB,`,
      `12${NBSP}FONDS,`,
      `0,25${NBSP}GOLD`,
    ]);
    expect(textOf(treeRow('Kategorien').querySelector('td')!)).toBe('');
    expect(textOf(treeRow('Ausgaben'))).toContain(formatAmount(findNode(demoTree, 'Expenses')!.amount!));
    // "Saldo" of an account is the balance of the last booked day (spec #456).
    const balance = (name: string) => demo.accounts.find((item) => item.account === `Assets:Broker:${name}`)!.balance!;
    const amountOf = (name: string) => treeRow(name).querySelector('td .eui-textNoWrap')!.textContent;
    expect(amountOf('Wertpapiere')).toBe(formatAmount(balance('Wertpapiere')));
    expect(amountOf('Verrechnungskonto')).toBe(formatAmount(balance('Verrechnungskonto')));
    expect(screen.getByText(`${treeSearchItems(shownTree(demoTree, false)).length} Konten und Kategorien`)).toBeInTheDocument();
    // D13: the sums of the categories are the sums of the running year.
    expect(screen.getByText(explanationText(demo.today))).toBeInTheDocument();
    // Equity is hidden (Q2).
    expect(screen.queryByText(/Equity/)).toBeNull();
  });

  it('has no period control, no chart and no entries: only the tree (spec #459, D12)', async () => {
    await renderPage();
    expect(screen.queryByRole('button', { name: /^Zeitraum auswählen/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: /^(Saldo in €|Betrag in €|Kein Diagramm)/ })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Legende' })).toBeNull();
    // The one table of the page is the tree. The page has no heading of the entries.
    expect([...document.querySelectorAll('table')]).toEqual([tree()]);
    expect(screen.queryByRole('heading', { name: 'Alle Konten' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Alle Konten anzeigen' })).toBeNull();
    expect(screen.queryAllByRole('heading', { level: 2 })).toEqual([]);
    expect(flyout()).toBeNull();
  });

  it('shows the columns "Buchungen", "Erste Buchung" and "Letzte Buchung" with the numbers of all years (spec #459, D13)', async () => {
    await renderPage();
    expect(within(tree()).getAllByRole('columnheader').map((cell) => textOf(cell).trim())).toEqual(['Konto', 'Saldo', 'Buchungen', 'Erste Buchung', 'Letzte Buchung']);
    expect(KONTENPLAN_COLUMNS.map((column) => column.title)).toEqual(['Buchungen', 'Erste Buchung', 'Letzte Buchung']);
    const expected = (account: string) => {
      const bookings = bookingsOf(account);
      return [formatCount(bookings.length), formatDate(bookings[0].date), formatDate(bookings[bookings.length - 1].date)];
    };
    // An account, a parent of accounts, a category and a parent of categories.
    expect(cellsOf('Giro').slice(1)).toEqual(expected('Assets:Bank:Giro'));
    expect(cellsOf('Broker').slice(1)).toEqual(expected('Assets:Broker'));
    expect(cellsOf('Lebensmittel').slice(1)).toEqual(expected('Expenses:Lebensmittel'));
    expect(cellsOf('Ausgaben').slice(1)).toEqual(expected('Expenses'));
    // "Depot" has bookings only in 2025: the numbers count all years, not the running year.
    expect(cellsOf('Depot').slice(1)).toEqual(expected('Assets:Depot'));
    expect(cellsOf('Depot')[3]).toBe('31.12.2025');
    // The numbers are the numbers of statsOfTree().
    const stat = statsOfTree(demoTree, demo.entries).get('Assets:Bank:Giro')!;
    expect(cellsOf('Giro').slice(1)).toEqual([formatCount(stat.count), formatDate(stat.first!), formatDate(stat.last!)]);
    // A group counts each booking below it.
    const konten = demo.entries.filter((entry) => entry.type === 'transaction' && entry.postings.some((posting) => /^(Assets|Liabilities)(:|$)/.test(posting.account)));
    expect(cellsOf('Konten')[1]).toBe(formatCount(konten.length));
    // PG-4, PG-7: the cells are right-aligned with tabular numerals.
    const cell = treeRow('Giro').querySelectorAll('td')[1];
    expect(cell.querySelector('.euiTableCellContent')!.className).toMatch(/right/);
    expect(cell.querySelector('.eui-textNumber.eui-textNoWrap')).not.toBeNull();
  });

  it('shows a 0 and two empty cells for a row without a booking (spec #459, D13)', async () => {
    await renderPage();
    expect(bookingsOf('Expenses:Wohnen:Kueche')).toEqual([]);
    expect(cellsOf('Küche').slice(1)).toEqual(['0', '', '']);
  });

  it('shows a closed account without a balance only with the filter, with the badge "Geschlossen" (Q10)', async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(within(tree()).queryByText('Sparbuch')).toBeNull();
    const filter = screen.getByRole('switch', { name: 'Geschlossene Konten anzeigen' });
    expect(filter).toHaveAttribute('aria-checked', 'false');
    await user.click(filter);
    expect(within(treeRow('Sparbuch')).getByText('Geschlossen')).toBeInTheDocument();
    await user.click(filter);
    expect(within(tree()).queryByText('Sparbuch')).toBeNull();
  });

  it('shows "Seite nicht gefunden" with one action for an unknown account (PG-15)', async () => {
    await renderPage('#konten/kontenplan/unknown');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kontenplan öffnen' })).toHaveAttribute('href', KONTENPLAN_HASH);
    expect(screen.queryByRole('treegrid')).toBeNull();
    expect(flyout()).toBeNull();
  });

  it('shows the empty state with /beancount:onboarding for a book without accounts (ST-2, L-22)', async () => {
    await renderPage(KONTENPLAN_HASH, { books: [{ ...demoHousehold(), accounts: [] }], isDemo: false });
    expect(screen.getByRole('heading', { name: 'Noch keine Konten', level: 2 })).toBeInTheDocument();
    const command = screen.getByText('/beancount:onboarding');
    expect(command.closest('code')).not.toBeNull();
    expect(command.closest('p')!.textContent).toBe('Ein Konto legst du im Chat mit /beancount:onboarding an.');
    expect(screen.queryByRole('treegrid')).toBeNull();
  });

  it('tells how to show the closed accounts when the book has only closed accounts (ST-1)', async () => {
    const book = demoHousehold();
    const closed = { ...book, accounts: [{ account: 'Assets:Alt', type: 'assets' as const, open: '2025-01-01', close: '2025-12-31', balance: 0, units: [], monthEnds: [] }] };
    await renderPage(KONTENPLAN_HASH, { books: [closed], isDemo: true });
    expect(screen.getByRole('heading', { name: 'Keine offenen Konten' })).toBeInTheDocument();
    expect(screen.getByText('Schalte „Geschlossene Konten anzeigen“ ein. Dann siehst du die geschlossenen Konten.')).toBeInTheDocument();
  });

  it('shows a skeleton with a label for the tree while the data load (ST-4)', async () => {
    await renderPage(KONTENPLAN_HASH, 'pending');
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Konten werden geladen')).toBeInTheDocument();
    // D12: the page has no entries, so no second skeleton.
    expect(screen.queryByLabelText('Einträge werden geladen')).toBeNull();
  });
});

describe('Page "Kontenplan": the details of an account (spec #459, D14, D15)', { timeout: 30000 }, () => {
  it('opens the details with a click on the name: the hash, `aria-current`, the facts, the last 10 bookings and the link to "Ist"', async () => {
    const user = userEvent.setup();
    await renderPage();
    const link = within(treeRow('Giro')).getByRole('link', { name: 'Giro' });
    expect(link).toHaveAttribute('href', '#konten/kontenplan/Assets:Bank:Giro');
    await user.click(link);
    await waitFor(() => expect(window.location.hash).toBe('#konten/kontenplan/Assets:Bank:Giro'));
    const details = await openFlyout('Giro');
    // PT-8: the tree stays visible, and the row is marked as the open row.
    expect(treeRow('Giro')).toHaveAttribute('aria-current', 'true');
    expect(tree().querySelectorAll('[aria-current]')).toHaveLength(1);
    expect(details).toHaveAccessibleName('Giro');
    expect(within(details).getByText('Konto', { selector: 'p' })).toBeInTheDocument();
    // An open account has no status.
    expect(fact('Status')).toBeUndefined();
    const giro = demo.accounts.find((account) => account.account === 'Assets:Bank:Giro')!;
    const bookings = bookingsOf('Assets:Bank:Giro');
    const newest = bookings[bookings.length - 1];
    // The key facts.
    expect(fact('Saldo')).toBe(formatAmount(giro.balance!));
    expect(fact('Buchungen')).toBe(formatCount(bookings.length));
    expect(fact('Letzte Buchung')).toBe(formatDate(newest.date));
    // The fields.
    expect(fact('Name im Haushaltsbuch')).toBe('Assets:Bank:Giro');
    expect(fact('Art')).toBe('Vermögen');
    expect(fact('Erste Buchung')).toBe(formatDate(bookings[0].date));
    expect(fact('Eröffnet')).toBe(formatDate(giro.open));
    expect(fact('Geschlossen')).toBeUndefined();
    // The section of the bookings: its title tells the numbers, and it is open.
    expect(bookings.length).toBeGreaterThan(LAST_BOOKINGS);
    expect(bookingsTitle(bookings.length)).toBe(`Die letzten 10 von ${bookings.length} Buchungen`);
    expect(within(details).getByRole('button', { name: bookingsTitle(bookings.length) })).toHaveAttribute('aria-expanded', 'true');
    // The sub-table: the newest 10 bookings, the newest first, as text (no second flyout).
    expect(within(details).getAllByRole('columnheader').map((cell) => textOf(cell).trim())).toEqual(['Datum', 'Beschreibung', 'Betrag']);
    expect(bookingRows()).toHaveLength(LAST_BOOKINGS);
    const dates = bookingRows().map((row) => textOf(row.querySelector('td')!));
    expect(dates).toEqual([...bookings].reverse().slice(0, LAST_BOOKINGS).map((entry) => formatDate(entry.date)));
    expect(details.querySelector('table a, table button')).toBeNull();
    expect(within(details).queryByRole('combobox')).toBeNull();
    // The link opens "Ist" with this account. The newest entry is in the running year: no period.
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute('href', '#konten/ist?konto=Assets:Bank:Giro');
    expect(entriesHash('Assets:Bank:Giro', newest.date.slice(0, 4), demo.today)).toBe('#konten/ist?konto=Assets:Bank:Giro');
  });

  it('opens the details with Enter on the row', async () => {
    await renderPage();
    treeRow('Sparkonto').focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(window.location.hash).toBe('#konten/kontenplan/Assets:Sparkonto'));
    await openFlyout('Sparkonto');
    expect(treeRow('Sparkonto')).toHaveAttribute('aria-current', 'true');
  });

  it('gives the link to "Ist" the year of the newest entry when it is not the running year (D14)', async () => {
    await renderPage('#konten/kontenplan/Liabilities:Kreditkarte');
    const details = await openFlyout('Kreditkarte');
    // "Kreditkarte" has its newest entry in 2025. The running year is 2026.
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute(
      'href',
      '#konten/ist?von=2025-01&bis=2025-12&konto=Liabilities:Kreditkarte',
    );
    expect(bookingsOf('Liabilities:Kreditkarte')).toHaveLength(1);
    expect(within(details).getByRole('button', { name: '1 Buchung' })).toBeInTheDocument();
    expect(bookingRows()).toHaveLength(1);
    expect(fact('Art')).toBe('Schulden');
  });

  it('shows "Kategorie" and "Summe dieses Jahr" for a category, with positive amounts (F-3)', async () => {
    await renderPage('#konten/kontenplan/Expenses:Lebensmittel');
    const details = await openFlyout('Lebensmittel');
    expect(within(details).getByText('Kategorie', { selector: 'p' })).toBeInTheDocument();
    expect(fact('Summe dieses Jahr')).toBe(formatAmount(findNode(demoTree, 'Expenses:Lebensmittel')!.amount!));
    expect(fact('Saldo')).toBeUndefined();
    expect(fact('Buchungen')).toBe(formatCount(bookingsOf('Expenses:Lebensmittel').length));
    const amounts = bookingRows().map((row) => textOf([...row.querySelectorAll('td')].at(-1)!));
    expect(amounts).toHaveLength(LAST_BOOKINGS);
    expect(amounts.every((text) => /^\d/.test(text))).toBe(true);
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute('href', '#konten/ist?konto=Expenses:Lebensmittel');
  });

  it('shows a sentence in place of the table for a row without a booking', async () => {
    await renderPage('#konten/kontenplan/Expenses:Wohnen:Kueche');
    const details = await openFlyout('Küche');
    expect(fact('Buchungen')).toBe('0');
    expect(fact('Letzte Buchung')).toBe('Keine');
    expect(fact('Erste Buchung')).toBeUndefined();
    expect(within(details).getByText(NO_BOOKINGS_CATEGORY)).toBeInTheDocument();
    expect(bookingRows()).toHaveLength(0);
    // The newest entry of "Küche" is its `open` entry of 2025: "Ist" shows it in that year.
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute(
      'href',
      '#konten/ist?von=2025-01&bis=2025-12&konto=Expenses:Wohnen:Kueche',
    );
  });

  it('gives the link to "Ist" no period for an account without an entry (D14)', async () => {
    const book = demoHousehold();
    const empty = { ...book, accounts: [...book.accounts, { account: 'Assets:Bargeld', type: 'assets' as const, open: '2026-01-01', close: null, balance: 0, units: [], monthEnds: [] }] };
    await renderPage('#konten/kontenplan/Assets:Bargeld', { books: [empty], isDemo: true });
    const details = await openFlyout('Bargeld');
    expect(cellsOf('Bargeld').slice(1)).toEqual(['0', '', '']);
    expect(within(details).getByText(NO_BOOKINGS)).toBeInTheDocument();
    expect(fact('Letzte Buchung')).toBe('Keine');
    expect(fact('Eröffnet')).toBe('01.01.2026');
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute('href', '#konten/ist?konto=Assets:Bargeld');
  });

  it('does not show "Eröffnet" for the date 01.01.1970 of the plugin (D13, D14)', async () => {
    const book = demoHousehold();
    const accounts = book.accounts.map((item) => (item.account === 'Assets:Bank:Giro' ? { ...item, open: '1970-01-01' } : item));
    await renderPage('#konten/kontenplan/Assets:Bank:Giro', { books: [{ ...book, accounts }], isDemo: true });
    const details = await openFlyout('Giro');
    expect(fact('Eröffnet')).toBeUndefined();
    expect(details.textContent).not.toContain('1970');
    expect(fact('Erste Buchung')).toBe(formatDate(bookingsOf('Assets:Bank:Giro')[0].date));
  });

  it('closes the details: the address of the page, with `baum`', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/kontenplan/Assets:Bank:Giro?baum=giro');
    const details = await openFlyout('Giro');
    await user.click(within(details).getByRole('button', { name: CLOSE_DETAILS_LABEL }));
    await waitFor(() => expect(window.location.hash).toBe('#konten/kontenplan?baum=giro'));
    await waitFor(() => expect(flyout()).toBeNull());
    expect(treeField()).toHaveValue('giro');
    expect(names()).toEqual(['Konten', 'Bank', 'Giro']);
    expect(tree().querySelector('[aria-current]')).toBeNull();
  });

  it('closes the details without `baum`: the address of the page', async () => {
    const user = userEvent.setup();
    await renderPage('#konten/kontenplan/Assets:Bank:Giro');
    const details = await openFlyout('Giro');
    await user.click(within(details).getByRole('button', { name: CLOSE_DETAILS_LABEL }));
    await waitFor(() => expect(window.location.hash).toBe(KONTENPLAN_HASH));
    await waitFor(() => expect(flyout()).toBeNull());
  });

  it.each(['Konten', 'Kategorien'])('shows the page without details at the address of the group "%s", and the group has no link (D14, D15)', async (group) => {
    await renderPage(`#konten/kontenplan/${group}`);
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Seite nicht gefunden' })).toBeNull();
    expect(flyout()).toBeNull();
    expect(tree().querySelector('[aria-current]')).toBeNull();
    expect(within(treeRow(group)).queryByRole('link')).toBeNull();
    // A click on a group row opens nothing and does not change the address.
    await userEvent.click(treeRow(group).querySelector('td')!);
    expect(window.location.hash).toBe(`#konten/kontenplan/${group}`);
    expect(flyout()).toBeNull();
  });

  it('opens the details for an old address with `von`, `bis` and `q`, and ignores the three (D15)', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Giro?von=2026-07&bis=2026-12&q=miete');
    const details = await openFlyout('Giro');
    expect(treeRow('Giro')).toHaveAttribute('aria-current', 'true');
    // No period: the sums of the categories are the sums of the running year, and each booking counts.
    expect(screen.getByText(explanationText(demo.today))).toBeInTheDocument();
    expect(cellsOf('Ausgaben')[0]).toBe(formatAmount(findNode(demoTree, 'Expenses')!.amount!));
    expect(fact('Buchungen')).toBe(formatCount(bookingsOf('Assets:Bank:Giro').length));
    expect(bookingRows()).toHaveLength(LAST_BOOKINGS);
    expect(screen.queryByRole('button', { name: /^Zeitraum auswählen/ })).toBeNull();
    // `q` is not a search of the tree: each row shows.
    expect(treeField()).toHaveValue('');
    expect(names()).toContain('Sparkonto');
    expect(within(details).getByRole('link', { name: SHOW_ALL_ENTRIES })).toHaveAttribute('href', '#konten/ist?konto=Assets:Bank:Giro');
  });

  it('shows a closed account that the address opens, with the status "Geschlossen" (D14, D16)', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Sparbuch');
    await openFlyout('Sparbuch');
    // D16: the open row shows without the switch.
    expect(screen.getByRole('switch', { name: 'Geschlossene Konten anzeigen' })).toHaveAttribute('aria-checked', 'false');
    expect(treeRow('Sparbuch')).toHaveAttribute('aria-current', 'true');
    expect(within(treeRow('Sparbuch')).getByText('Geschlossen')).toBeInTheDocument();
    expect(fact('Status')).toBe('Geschlossen');
    const sparbuch = demo.accounts.find((account) => account.account === 'Assets:Bank:Sparbuch')!;
    expect(fact('Geschlossen')).toBe(formatDate(sparbuch.close!));
  });
});
