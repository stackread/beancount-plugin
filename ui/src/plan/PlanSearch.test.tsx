// The search of the tables of a draft and of the active plan (TB-13, spec #451, ticket #686).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { demoSource } from '../data/demoSource';
import type { DataSource } from '../data/DataSource';
import { DEMO_NOT_REACHABLE_ID, DEMO_PROPOSAL_ID, demoDrafts } from '../demo/plan';
import { stubChartSize } from '../test/chartSize';
import { dateButton, openDateControl, selectRange } from '../test/dateControl';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubTextMeasure } from '../test/textMeasure';
import { draftHash } from './PlanPages';

stubChartSize();
stubTextMeasure();

// The tabs load 4 kinds of data: under the load of the full suite this takes more than 1 second.
const LOAD = { timeout: 10_000 };
const DRAFT = draftHash(DEMO_PROPOSAL_ID);

function renderApp(hash: string, source: DataSource = demoSource) {
  window.location.hash = hash;
  return renderWithEui(<App source={source} onNewBuild={() => undefined} />);
}

const field = (name: string) => screen.findByRole('combobox', { name }, LOAD);
const queryTable = (name: RegExp) => screen.queryByRole('table', { name });
const table = (name: RegExp) => screen.getByRole('table', { name });
/** The names of the rows of a table, with the group rows. */
const rowNames = (name: RegExp) =>
  within(table(name))
    .getAllByRole('rowheader')
    .map((cell) => cell.textContent);
/** An EuiBasicTable. EUI renders its caption again with a delay after each change of its rows. */
const basicTable = (name: RegExp) => screen.findByRole('table', { name }, LOAD);
/** The names in the first column of an EuiBasicTable. */
const accountNames = async (name: RegExp) =>
  [...(await basicTable(name)).querySelectorAll('tbody tr')].map((row) => row.querySelector('td .euiTableCellContent')?.textContent);
/** The amounts of the row with this name, without the no-break space. */
const amounts = (name: RegExp, row: string) => {
  const cell = within(table(name)).getByText(row, { selector: 'strong, span' });
  return [...cell.closest('tr')!.querySelectorAll('td .eui-textNumber')].map((item) => item.textContent?.replace(/\u00a0/g, ' '));
};
const count = (subject: string) => document.querySelector(`[data-test-subj="${subject}"]`)?.textContent ?? null;
const resetButtons = () => screen.queryAllByRole('button', { name: 'Filter zurücksetzen' });
const INCOME = /^Einnahmen pro Monat/;
const EXPENSES = /^Ausgaben pro Monat/;
const GRID = /^Ausgaben des Plans/;
const ACCOUNTS = /^Konten mit Saldo/;
const DEBTS = /^Schulden im Plan/;

async function search(name: string, text: string) {
  const input = await field(name);
  await userEvent.click(input);
  await userEvent.paste(text);
  return input;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('search in the tab "Übersicht" of a plan (TB-13)', () => {
  it('has one search and one count line for "Einnahmen" and "Ausgaben"', async () => {
    renderApp(DRAFT);
    await field('Kategorien durchsuchen');
    expect(screen.getAllByRole('combobox', { name: /durchsuchen$/ })).toHaveLength(1);
    expect(count('planCategoryCount')).toBe('16 Kategorien');
    expect(screen.getByRole('button', { name: /^Gruppe/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Spalten auswählen' })).toBeNull();
    expect(resetButtons()).toHaveLength(0);
    // The count line is above "Einnahmen".
    const line = document.querySelector('[data-test-subj="planCategoryCount"]')!;
    const heading = screen.getByRole('heading', { name: 'Einnahmen', level: 3 });
    expect(line.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows only the matching rows and no table without a match', async () => {
    renderApp(DRAFT);
    await search('Kategorien durchsuchen', 'kategorie:miete');
    expect(queryTable(INCOME)).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Einnahmen' })).toBeNull();
    expect(rowNames(EXPENSES)).toEqual(['Fixkosten', 'Miete']);
    expect(count('planCategoryCount')).toBe('1 von 16 Kategorien');
  });

  it('sums the matching rows in the group row and in "Summe", and keeps "Einnahmen minus Ausgaben" (PT-13)', async () => {
    renderApp(DRAFT);
    await field('Kategorien durchsuchen');
    const balance = () =>
      [...screen.getByText('Einnahmen minus Ausgaben, Vorschlag').closest('dl')!.querySelectorAll('dd')].map((item) => item.textContent);
    const before = balance();
    const all = amounts(EXPENSES, 'Summe');
    await search('Kategorien durchsuchen', 'kategorie:miete');
    const rent = amounts(EXPENSES, 'Miete');
    expect(rent).toHaveLength(4);
    expect(amounts(EXPENSES, 'Fixkosten')).toEqual(rent);
    expect(amounts(EXPENSES, 'Summe')).toEqual(rent);
    expect(rent).not.toEqual(all);
    expect(balance()).toEqual(before);
  });

  it('finds the rows of a group and of an amount', async () => {
    renderApp(DRAFT);
    await search('Kategorien durchsuchen', 'gruppe:einnahmen vorschlag>1000');
    expect(rowNames(INCOME)).toContain('Gehalt Vollzeit');
    expect(queryTable(EXPENSES)).toBeNull();
  });

  it('shows one empty state without a match in both tables, and its button empties the search (ST-2)', async () => {
    renderApp(DRAFT);
    await search('Kategorien durchsuchen', 'gibtesnicht');
    expect(screen.getByRole('heading', { name: 'Keine Kategorie gefunden', level: 3 })).toBeInTheDocument();
    expect(queryTable(INCOME)).toBeNull();
    expect(queryTable(EXPENSES)).toBeNull();
    expect(screen.getByText('Einnahmen minus Ausgaben, Vorschlag')).toBeInTheDocument();
    expect(resetButtons()).toHaveLength(1);
    await userEvent.click(resetButtons()[0]);
    expect(count('planCategoryCount')).toBe('16 Kategorien');
    expect(table(INCOME)).toBeInTheDocument();
    expect(window.location.hash).toBe(DRAFT);
  });

  it('has the field "Plan" in place of "Vorschlag" on the page "Aktiver Plan" (V-11)', async () => {
    const draft = demoDrafts().find((item) => item.id === DEMO_PROPOSAL_ID)!;
    const source = new FakeSource();
    source.activeAnswer = {
      plan: { ...draft.proposal!, name: draft.name, approved: '2026-12-13', currency: 'EUR', commit: 'c1' },
      message: '',
    };
    renderApp('#plan/aktiv?q=plan%3E1000', source);
    expect(await field('Kategorien durchsuchen')).toHaveValue('plan>1000');
    expect(rowNames(INCOME)).toContain('Gehalt Vollzeit');
  });
});

describe('search in the year grid of a plan (TB-13, PT-13)', () => {
  it('has the search, the filter "Gruppe" and the years of the plan at the left of the field', async () => {
    renderApp(`${DRAFT}?ansicht=monate`);
    const input = await field('Kategorien durchsuchen');
    expect(screen.getByRole('button', { name: /^Gruppe/ })).toBeInTheDocument();
    // The options have the order of the group rows (FL-9).
    await userEvent.click(screen.getByRole('button', { name: /^Gruppe/ }));
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      expect.stringMatching(/^Fixkosten/),
      expect.stringMatching(/^Variabel/),
      expect.stringMatching(/^Sparen und Kredit/),
    ]);
    await userEvent.keyboard('{Escape}');
    const years = screen.getByRole('group', { name: 'Jahr des Plans' });
    expect(years.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await userEvent.click(input);
    await userEvent.paste('miete');
    expect(rowNames(GRID)).toEqual(['Fixkosten', 'Miete']);
    expect(count('monthGridCount')).toBe('1 von 13 Kategorien');
  });

  it('keeps the search for a change of the year, also a condition on the sum of the year', async () => {
    renderApp(`${DRAFT}?ansicht=monate`);
    await search('Kategorien durchsuchen', 'summe>5000');
    const shown = count('monthGridCount');
    expect(shown).toMatch(/^\d+ von 13 Kategorien$/);
    await userEvent.click(screen.getByRole('button', { name: '2028' }));
    expect(await screen.findByRole('table', { name: /2028/ }, LOAD)).toBeInTheDocument();
    expect(window.location.hash).toBe(`${DRAFT}?ansicht=monate&jahr=2028&q=summe%3E5000`);
    expect(screen.getByRole('combobox')).toHaveValue('summe>5000');
    expect(count('monthGridCount')).toMatch(/^\d+ von 13 Kategorien$/);
  });
});

describe('search in the tab "Konten und Schulden" of a plan (TB-13)', () => {
  it('gives each table its own search in its own parameter of the address', async () => {
    renderApp(`${DRAFT}?ansicht=konten`);
    await search('Konten durchsuchen', 'saldo<0');
    expect(await accountNames(ACCOUNTS)).toEqual(['Kredit', 'Kreditkarte']);
    expect(await accountNames(DEBTS)).toEqual(['Kreditkarte', 'Kredit']);
    expect([count('planAccountCount'), count('planDebtCount')]).toEqual(['2 von 4 Konten', '2 Schulden']);
    await search('Schulden durchsuchen', 'zinssatz>4');
    expect(await accountNames(DEBTS)).toEqual(['Kreditkarte']);
    expect(await accountNames(ACCOUNTS)).toEqual(['Kredit', 'Kreditkarte']);
    expect(count('planDebtCount')).toBe('1 von 2 Schulden');
    expect(window.location.hash).toBe(`${DRAFT}?ansicht=konten&q=saldo%3C0&schulden=zinssatz%3E4`);
  });

  it('finds an account by its rate, and not an account without one', async () => {
    renderApp(`${DRAFT}?ansicht=konten`);
    const input = await search('Konten durchsuchen', 'zinssatz>4');
    expect(await accountNames(ACCOUNTS)).toEqual(['Kreditkarte']);
    await userEvent.clear(input);
    await userEvent.paste('mindestrate<100');
    expect(await accountNames(ACCOUNTS)).toEqual(['Kreditkarte']);
  });

  it('sums the debts that the search finds, and finds a month of the last payment', async () => {
    renderApp(`${DRAFT}?ansicht=konten`);
    await search('Schulden durchsuchen', 'letztezahlung:12.2028');
    expect(await accountNames(DEBTS)).toEqual(['Kredit']);
    expect(within(await basicTable(DEBTS)).getAllByText('7.400 €')).toHaveLength(2);
    expect(within(await basicTable(DEBTS)).queryByText('10.000 €')).toBeNull();
    const input = screen.getByRole('combobox', { name: 'Schulden durchsuchen' });
    await userEvent.clear(input);
    await userEvent.paste('zinsen>330');
    expect(await accountNames(DEBTS)).toEqual(['Kreditkarte']);
  });

  it('shows the empty state of one table and keeps the other one (ST-2)', async () => {
    renderApp(`${DRAFT}?ansicht=konten&schulden=gibtesnicht`);
    expect(await screen.findByRole('heading', { name: 'Keine Schuld gefunden', level: 3 }, LOAD)).toBeInTheDocument();
    expect(queryTable(DEBTS)).toBeNull();
    expect(await basicTable(ACCOUNTS)).toBeInTheDocument();
    await userEvent.click(resetButtons()[0]);
    expect(await basicTable(DEBTS)).toBeInTheDocument();
    await search('Konten durchsuchen', 'gibtesnicht');
    expect(screen.getByRole('heading', { name: 'Kein Konto gefunden', level: 3 })).toBeInTheDocument();
  });
});

describe('the date button of "Schulden im Plan" (TB-13, FL-8)', () => {
  const SHORT = `${draftHash(DEMO_NOT_REACHABLE_ID)}?ansicht=konten`;
  const named = (panel: Awaited<ReturnType<typeof openDateControl>>) =>
    panel.queryAllByRole('button', { name: /^Nächste/ }).map((button) => button.textContent?.replace(/\u00a0/g, ' '));

  it('offers only the coming ranges with a last payment, from the month of the last booked day', async () => {
    // The book ends on 07.12.2026. The last payments are in April and September 2027, so
    // "Nächste 3 Monate" (to März 2027) has no row.
    renderApp(SHORT);
    await field('Schulden durchsuchen');
    expect(screen.getAllByRole('button', { name: /Zeitraum auswählen$/ })).toHaveLength(1);
    expect(dateButton()).toHaveTextContent('Letzte Zahlung');
    const panel = await openDateControl();
    expect(named(panel)).toEqual(['Nächste 6 Monate', 'Nächste 12 Monate']);
    expect(panel.getByText('Erster Monat')).toBeInTheDocument();
    expect(panel.getByText('Letzter Monat')).toBeInTheDocument();
  });

  it('writes the range into "schulden" and keeps the search of "Konten"', async () => {
    renderApp(`${SHORT}&q=saldo%3C0`);
    await field('Schulden durchsuchen');
    await selectRange('Nächste 6 Monate');
    expect(await accountNames(DEBTS)).toEqual(['Kreditkarte']);
    expect(dateButton()).toHaveTextContent('Dezember 2026–Juni 2027');
    await selectRange('Nächste 12 Monate');
    expect(screen.getByRole('combobox', { name: 'Schulden durchsuchen' })).toHaveValue('letztezahlung>=12.2026 letztezahlung<=12.2027');
    expect(screen.getByRole('combobox', { name: 'Konten durchsuchen' })).toHaveValue('saldo<0');
    expect(dateButton()).toHaveTextContent('Dezember 2026–Dezember 2027');
    expect(count('planDebtCount')).toBe('2 von 2 Schulden');
  });

  it('shows only the two fields when each last payment is after 12 months, and shows a typed month', async () => {
    renderApp(`${DRAFT}?ansicht=konten&schulden=letztezahlung%3A12.2028`);
    await field('Schulden durchsuchen');
    expect(dateButton()).toHaveTextContent('Dezember 2028');
    expect(await accountNames(DEBTS)).toEqual(['Kredit']);
    const panel = await openDateControl();
    expect(named(panel)).toEqual([]);
    expect(panel.getByText('Erster Monat')).toBeInTheDocument();
  });
});

describe('the search of a plan in the address (PG-3)', () => {
  it('keeps "q" and "schulden" on a reload', async () => {
    const first = renderApp(`${DRAFT}?ansicht=konten`);
    await search('Konten durchsuchen', 'saldo<0');
    await search('Schulden durchsuchen', 'kredit');
    first.unmount();
    renderApp(window.location.hash);
    expect(await field('Konten durchsuchen')).toHaveValue('saldo<0');
    expect(await field('Schulden durchsuchen')).toHaveValue('kredit');
  });

  it('removes both for a change of the tab, and keeps them in the link of the open tab', async () => {
    renderApp(`${DRAFT}?ansicht=konten&jahr=2028&q=giro&schulden=kredit`);
    await field('Konten durchsuchen');
    expect(screen.getByRole('tab', { name: 'Konten und Schulden' })).toHaveAttribute('href', window.location.hash);
    const overview = screen.getByRole('tab', { name: 'Übersicht' });
    expect(overview).toHaveAttribute('href', `${DRAFT}?jahr=2028`);
    await act(async () => overview.click());
    await waitFor(() => expect(window.location.hash).toBe(`${DRAFT}?jahr=2028`));
    expect(await field('Kategorien durchsuchen')).toHaveValue('');
    expect(count('planCategoryCount')).toBe('16 Kategorien');
  });

  it('announces an error of the search once and keeps the last valid result (FL-9)', async () => {
    renderApp(`${DRAFT}?ansicht=konten`);
    await search('Konten durchsuchen', 'saldo<abc');
    await waitFor(() => expect(count('planAccountCount')).toContain('Ergebnis der letzten gültigen Suche'), LOAD);
    // The live region and the error line.
    expect(screen.getAllByText(/„abc“ ist keine Zahl/)).toHaveLength(2);
    expect(await accountNames(ACCOUNTS)).toHaveLength(4);
  });
});
