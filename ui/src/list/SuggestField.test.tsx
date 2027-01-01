// Tests of the search field with suggestions in the toolbar of a table (spec #451, Q18 and Q19):
// the keys, the roles of a combobox, the syntax reference and the error line. The suggestions for
// each text and cursor have their tests in suggestions.test.ts.
import { describe, expect, it } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithEui } from '../test/renderWithEui';
import { TableCount, TableToolbar, useTableSearch } from './TableToolbar';
import { QUERY_ERROR_DELAY_MS } from './useQuerySearch';
import type { SearchSchema } from './types';

interface Row {
  payee: string;
  date: string;
  amount: number;
  status: 'open' | 'done';
  type: string;
}

const rows: Row[] = [
  { payee: 'Supermarkt Nord', date: '2026-11-03', amount: -66.87, status: 'open', type: 'Ausgabe' },
  { payee: 'Supermarkt Nord', date: '2026-11-04', amount: -4.5, status: 'done', type: 'Ausgabe' },
  { payee: 'Stadtwerke', date: '2026-11-05', amount: -50, status: 'done', type: 'Ausgabe' },
  { payee: 'Giro', date: '2026-01-01', amount: 0, status: 'done', type: 'Konto eröffnet' },
];

const schema: SearchSchema<Row> = {
  texts: { singular: 'Eintrag', plural: 'Einträge', searchPlaceholder: 'Einträge durchsuchen' },
  columns: [
    { field: 'date', name: 'Datum', type: 'date' },
    { field: 'payee', name: 'Empfänger', type: 'text' },
    { field: 'status', name: 'Status', type: 'status' },
    { field: 'amount', name: 'Betrag', type: 'amount' },
  ],
  searchFields: ['payee'],
  filters: [{ field: 'type', label: 'Art', hiddenValues: ['Konto eröffnet'] }],
  status: {
    field: 'status',
    display: 'badge',
    values: { open: { label: 'Zu prüfen', severity: 'warning' }, done: { label: 'Gebucht', severity: 'good' } },
  },
};

function Table() {
  const search = useTableSearch({ schema, items: rows });
  return (
    <>
      <TableToolbar search={search} />
      <TableCount search={search} />
      <button>Danach</button>
    </>
  );
}

const field = () => screen.getByRole('combobox', { name: 'Einträge durchsuchen' }) as HTMLInputElement;
const list = () => screen.queryByRole('listbox', { name: 'Vorschläge für die Suche' });
const options = () => within(list()!).getAllByRole('option');
const option = (name: RegExp) => within(list()!).getByRole('option', { name });
/** The active row, as a screen reader finds it. */
const activeRow = () => {
  const id = field().getAttribute('aria-activedescendant');
  return id === null ? null : document.getElementById(id);
};
const reference = () => screen.queryByRole('heading', { name: 'Suchsyntax der Einträge' });
const SYNTAX = /^Suchsyntax anzeigen/;

describe('the suggestions of the search field', () => {
  it('opens with a click into the empty field: the fields of the table, each with a token and its type', async () => {
    renderWithEui(<Table />);
    expect(field()).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(list()).toBeNull());
    await userEvent.click(field());
    expect(field()).toHaveAttribute('aria-expanded', 'true');
    expect(field()).toHaveAttribute('aria-controls', list()!.id);
    expect(screen.getByText('Felder')).toBeInTheDocument();
    expect(options().map((row) => row.textContent)).toEqual([
      'datumDatum',
      'empfängerText',
      'statusStatus',
      'betragBetrag',
      'artText',
      'Suchsyntax anzeigen',
    ]);
    await waitFor(() =>
      expect([...list()!.querySelectorAll('.euiToken svg')].map((icon) => icon.getAttribute('data-icon-type'))).toEqual([
        'tokenDate',
        'tokenString',
        'tokenString',
        'tokenNumber',
        'tokenString',
      ]),
    );
    // No tooltip of the browser (H-4a), and no active row: Enter writes nothing.
    expect(list()!.querySelector('title, [title]')).toBeNull();
    expect(activeRow()).toBeNull();
    await userEvent.keyboard('{Enter}');
    expect(field()).toHaveValue('');
  });

  it('writes the field with "sta" and Enter, then the value with Enter; the focus stays in the field', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.keyboard('sta');
    expect(activeRow()).toHaveTextContent('status');
    expect(activeRow()).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(field()).toHaveValue('status:');
    expect(screen.getByText('Werte')).toBeInTheDocument();
    expect(options().map((row) => row.textContent)).toEqual(['Gebucht', 'Zu prüfen', 'Suchsyntax anzeigen']);
    await userEvent.keyboard('{Enter}');
    expect(field()).toHaveValue('status:gebucht ');
    expect(field().selectionStart).toBe('status:gebucht '.length);
    expect(field()).toHaveFocus();
    expect(screen.getByText('2 von 3 Einträge')).toBeInTheDocument();
    // The next condition can follow.
    await userEvent.keyboard('stadt');
    expect(field()).toHaveValue('status:gebucht stadt');
  });

  it('writes a suggestion in the middle of the text: the other text stays and the cursor is after it', async () => {
    renderWithEui(<Table />);
    await userEvent.type(field(), 'nord  betrag<0', { initialSelectionStart: 0, initialSelectionEnd: 0 });
    act(() => field().setSelectionRange(5, 5));
    await userEvent.keyboard('sta{Enter}{ArrowDown}{Enter}');
    expect(field()).toHaveValue('nord status:"zu prüfen" betrag<0');
    expect(field().selectionStart).toBe('nord status:"zu prüfen"'.length);
    expect(screen.getByText('1 von 3 Einträge')).toBeInTheDocument();
  });

  it('writes a suggestion with a click and keeps the focus in the field', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.click(option(/^betrag/));
    expect(field()).toHaveValue('betrag');
    expect(field()).toHaveFocus();
    expect(options().map((row) => row.textContent)).not.toContain('betrag:enthält');
    await userEvent.click(option(/^betrag<=/));
    expect(field()).toHaveValue('betrag<=');
  });

  it('shows the format of an amount and of a date; a click on it writes nothing', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.keyboard('betrag>');
    expect(screen.getByText('Format')).toBeInTheDocument();
    expect(option(/^12,50/)).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(option(/^12,50/));
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(field()).toHaveValue('betrag>');
    await userEvent.clear(field());
    await userEvent.keyboard('datum:');
    expect(options().map((row) => row.textContent)).toEqual(['07.12.2026Tag', '11.2026Monat', '2026Jahr', 'Suchsyntax anzeigen']);
  });

  it('takes the values from the rows that the table shows without a search', async () => {
    renderWithEui(<Table />);
    await userEvent.type(field(), 'art:');
    expect(options().map((row) => row.textContent)).toEqual(['Ausgabe', 'Suchsyntax anzeigen']);
  });

  it('moves the active row with the arrow keys, from the last entry to the first and back', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.keyboard('{ArrowDown}');
    expect(activeRow()).toHaveTextContent('datum');
    await userEvent.keyboard('{ArrowUp}');
    expect(activeRow()).toHaveTextContent(SYNTAX);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(activeRow()).toHaveTextContent('empfänger');
    expect(field()).toHaveFocus();
  });

  it('closes the list with Escape and keeps the text; an arrow key and typing open it again', async () => {
    renderWithEui(<Table />);
    await userEvent.type(field(), 'sta');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(list()).toBeNull());
    expect(field()).toHaveValue('sta');
    expect(field()).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(list()).not.toBeNull();
    await userEvent.keyboard('{Escape}t');
    expect(list()).not.toBeNull();
  });

  it('opens when Tab enters the field; Tab leaves the field and closes the list', async () => {
    renderWithEui(<Table />);
    await userEvent.tab();
    expect(field()).toHaveFocus();
    expect(list()).not.toBeNull();
    await userEvent.tab();
    expect(field()).not.toHaveFocus();
    await waitFor(() => expect(list()).toBeNull());
  });

  it('has no list for free text', async () => {
    renderWithEui(<Table />);
    await userEvent.type(field(), 'nord');
    await waitFor(() => expect(list()).toBeNull());
    expect(field()).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('"Suchsyntax anzeigen" (H-21)', () => {
  it('is the last entry: the arrow keys and Enter open the reference; after its close the field has the focus and the list is closed', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.keyboard('{ArrowUp}{Enter}');
    expect(reference()).toHaveFocus();
    await waitFor(() => expect(list()).toBeNull());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(reference()).toBeNull());
    await waitFor(() => expect(field()).toHaveFocus());
    await waitFor(() => expect(list()).toBeNull());
    await userEvent.click(field());
    expect(list()).not.toBeNull();
  });

  it('opens with a click on the entry', async () => {
    renderWithEui(<Table />);
    await userEvent.click(field());
    await userEvent.click(option(SYNTAX));
    expect(reference()).toHaveFocus();
  });

  it('is an action of the error line, which shows when the list is closed', async () => {
    renderWithEui(<Table />);
    await userEvent.type(field(), 'farbe:rot');
    await waitFor(() => expect(list()).toBeNull());
    const error = await screen.findByText(/„farbe“ ist kein Feld dieser Liste/, { selector: '.euiFormErrorText' }, { timeout: QUERY_ERROR_DELAY_MS * 3 });
    expect(field().getAttribute('aria-describedby')).toContain(error.id);
    await userEvent.click(within(error).getByRole('button', { name: 'Suchsyntax anzeigen' }));
    expect(reference()).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Suchsyntax schließen' }));
    await waitFor(() => expect(field()).toHaveFocus());
    await waitFor(() => expect(list()).toBeNull());
  });
});
