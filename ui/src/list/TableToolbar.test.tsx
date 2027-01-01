// Tests of useTableSearch, TableToolbar and TableCount with a plain SearchSchema, not a ListConfig
// (spec #247, ticket #248): a table without ListTable gets the same toolbar (TB-13).
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiButtonEmpty } from '@elastic/eui';
import { renderWithEui } from '../test/renderWithEui';
import { TableCount, TableToolbar, useTableSearch } from './TableToolbar';
import { QUERY_ERROR_DELAY_MS } from './useQuerySearch';
import { showSyntaxHelp } from '../test/syntaxHelp';
import type { SearchSchema } from './types';

interface Row {
  category: string;
  group: string;
  expected: number;
  status: 'over' | 'ok';
}

const rows: Row[] = [
  { category: 'Lebensmittel', group: 'Haushalt', expected: 7400, status: 'over' },
  { category: 'Drogerie', group: 'Haushalt', expected: 600, status: 'ok' },
  { category: 'Treibstoff', group: 'Auto', expected: 1300, status: 'ok' },
];

// A plain schema: no title, no itemId, no firstUse, no noResults. It is not a ListConfig.
const schema: SearchSchema<Row> = {
  texts: { singular: 'Kategorie', plural: 'Kategorien', searchPlaceholder: 'Kategorien durchsuchen' },
  columns: [
    { field: 'category', name: 'Kategorie', type: 'text' },
    { field: 'expected', name: 'Erwartet bis Jahresende', type: 'wholeAmount', searchName: 'erwartet' },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['category'],
  // A field of a filter without a column: `gruppe` (H-28).
  filters: [
    { field: 'group', label: 'Gruppe' },
    { field: 'status', label: 'Status' },
  ],
  status: {
    field: 'status',
    display: 'badge',
    values: { over: { label: 'Über Budget', severity: 'warning' }, ok: { label: 'Im Budget', severity: 'good' } },
  },
};

function Table({ onChange }: { onChange?: () => void }) {
  const search = useTableSearch({ schema, items: rows, onChange });
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  return (
    <>
      <TableToolbar
        search={search}
        controls={<EuiButtonEmpty size="s">Ansicht</EuiButtonEmpty>}
        columns={{
          options: [{ key: 'expected', label: 'Erwartet bis Jahresende', visible: !hidden.has('expected') }],
          onChange: setHidden,
        }}
      />
      <TableCount search={search} />
      <ul aria-label="Zeilen">
        {search.matches.map((row) => (
          <li key={row.category}>{row.category}</li>
        ))}
      </ul>
      <p data-testid="hidden">{[...hidden].join(',')}</p>
    </>
  );
}

/** A table with only the toolbar and the count line. */
function PlainTable({ schema: own, items = rows }: { schema: SearchSchema<Row>; items?: Row[] }) {
  const search = useTableSearch({ schema: own, items });
  return (
    <>
      <TableToolbar search={search} />
      <TableCount search={search} />
    </>
  );
}

const isBefore = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
const searchBox = () => screen.getByRole('combobox', { name: 'Kategorien durchsuchen' });
const type = (text: string) => fireEvent.change(searchBox(), { target: { value: text } });
const shownRows = () =>
  within(screen.getByRole('list', { name: 'Zeilen' }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);

afterEach(() => {
  vi.useRealTimers();
});

describe('useTableSearch and TableToolbar with a plain SearchSchema (TB-13)', () => {
  it('shows the toolbar with the controls, the search field, the filters and the count line', () => {
    renderWithEui(<Table />);
    expect(searchBox()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ansicht' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gruppe/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spalten auswählen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
    expect(screen.getByText('3 Kategorien')).toBeInTheDocument();
  });

  it('shows "Spalten auswählen" in its own row above the control of the view, the field and the filters', () => {
    renderWithEui(<Table />);
    const columns = screen.getByRole('button', { name: 'Spalten auswählen' });
    const row = searchBox().closest('.euiFlexGroup')!;
    expect(row).not.toContainElement(columns);
    const order = [columns, screen.getByRole('button', { name: 'Ansicht' }), searchBox(), screen.getByRole('button', { name: /Gruppe/ })];
    order.slice(1).forEach((element, index) => expect(isBefore(order[index], element)).toBe(true));
    for (const element of order.slice(1)) expect(row).toContainElement(element);
  });

  it('has no row for the columns when the user can hide no column', () => {
    renderWithEui(<PlainTable schema={schema} />);
    expect(screen.queryByRole('button', { name: 'Spalten auswählen' })).not.toBeInTheDocument();
  });

  it('finds the rows of a clause, calls onChange and empties the search with "Filter zurücksetzen"', () => {
    const onChange = vi.fn();
    renderWithEui(<Table onChange={onChange} />);
    type('gruppe:haushalt erwartet>1000');
    expect(shownRows()).toEqual(['Lebensmittel']);
    expect(screen.getByText('1 von 3 Kategorien')).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(searchBox()).toHaveValue('');
    expect(shownRows()).toHaveLength(3);
  });

  it('writes the clause of a filter into the search text (FL-9)', async () => {
    renderWithEui(<Table />);
    fireEvent.click(screen.getByRole('button', { name: /Status/ }));
    await userEvent.click(screen.getByRole('option', { name: /Über Budget/ }));
    expect(searchBox()).toHaveValue('status:"über budget"');
    expect(shownRows()).toEqual(['Lebensmittel']);
  });

  it('shows the error after a pause and keeps the last valid result with the note (E-17, FL-9)', () => {
    vi.useFakeTimers();
    renderWithEui(<Table />);
    type('treib');
    type('erwartet>12x');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(shownRows()).toEqual(['Treibstoff']);
    expect(screen.getByText('1 von 3 Kategorien, Ergebnis der letzten gültigen Suche')).toBeInTheDocument();
  });

  it('gives the hidden columns of "Spalten auswählen" to the table', async () => {
    renderWithEui(<Table />);
    fireEvent.click(screen.getByRole('button', { name: 'Spalten auswählen' }));
    await userEvent.click(screen.getByRole('option', { name: /Erwartet bis Jahresende/ }));
    expect(screen.getByTestId('hidden')).toHaveTextContent('expected');
  });

  it('lists the short field name with the full column title in the syntax reference (H-28, Q11)', () => {
    renderWithEui(<Table />);
    showSyntaxHelp(searchBox());
    const reference = screen.getByRole('heading', { name: 'Suchsyntax der Kategorien' }).closest('.euiFlyout') as HTMLElement;
    const names = within(reference).getAllByRole('term').map((term) => term.textContent);
    expect(names).toEqual(expect.arrayContaining(['kategorie', 'erwartet', 'status', 'gruppe']));
    expect(names).not.toContain('erwartetbisjahresende');
    const expected = within(reference).getByText('erwartet').closest('dt')!.nextElementSibling!;
    expect(expected).toHaveTextContent('Spalte „Erwartet bis Jahresende“. Betrag:');
  });
});

describe('TableCount (TB-2, FL-9)', () => {
  const count = (text: string) => screen.getByText(text);

  it('tells the number of rows without a search, and "5 von 14" during a search', () => {
    renderWithEui(<PlainTable schema={{ ...schema, texts: { ...schema.texts, pluralDative: 'Kategorien (Dativ)' } }} />);
    expect(count('3 Kategorien')).toBeInTheDocument();
    type('haushalt');
    expect(count('0 von 3 Kategorien (Dativ)')).toBeInTheDocument();
    type('gruppe:haushalt');
    expect(count('2 von 3 Kategorien (Dativ)')).toBeInTheDocument();
  });

  it('uses the singular for 1 row', () => {
    renderWithEui(<PlainTable schema={schema} items={rows.slice(0, 1)} />);
    expect(count('1 Kategorie')).toBeInTheDocument();
    type('lebens');
    expect(count('1 von 1 Kategorie')).toBeInTheDocument();
  });

  it('has "Filter zurücksetzen" in the line of the count, after the count, only with a search text', () => {
    renderWithEui(<PlainTable schema={schema} />);
    const reset = () => screen.queryByRole('button', { name: 'Filter zurücksetzen' });
    expect(reset()).toBeNull();
    type('drogerie');
    const line = count('1 von 3 Kategorien').closest('.euiFlexGroup')!;
    expect(line).toContainElement(reset());
    expect(isBefore(count('1 von 3 Kategorien'), reset()!)).toBe(true);
    expect(searchBox().closest('.euiFlexGroup')).not.toContainElement(reset());
    fireEvent.click(reset()!);
    expect(searchBox()).toHaveValue('');
    expect(reset()).toBeNull();
  });
});

describe('the count line on a narrow width (TB-13)', () => {
  it('keeps the reset in the line of the count: the text wraps, the line does not', () => {
    renderWithEui(<PlainTable schema={schema} />);
    type('drogerie');
    const line = screen.getByRole('button', { name: 'Filter zurücksetzen' }).closest('.euiFlexGroup')!;
    expect(getComputedStyle(line).flexWrap).not.toBe('wrap');
  });
});

describe('the filters of TableToolbar (FL-9)', () => {
  const withGroups = (number: number): Row[] =>
    Array.from({ length: number }, (_, index) => ({ ...rows[0], category: `K${index}`, group: `Gruppe ${index}` }));
  const groupSchema: SearchSchema<Row> = { ...schema, filters: [{ field: 'group', label: 'Gruppe' }] };

  it.each([
    [1, false],
    [2, true],
    [12, true],
    [13, false],
  ])('a menu with %i options: it shows is %s', (number, isShown) => {
    renderWithEui(<PlainTable schema={groupSchema} items={withGroups(number)} />);
    expect(screen.queryByRole('button', { name: /^Gruppe/ }) !== null).toBe(isShown);
  });

  it('keeps the field of a filter that does not show in the search syntax', () => {
    renderWithEui(<PlainTable schema={groupSchema} items={withGroups(13)} />);
    type('gruppe:"gruppe 12"');
    expect(screen.getByText('1 von 13 Kategorien')).toBeInTheDocument();
  });

  const toggleSchema: SearchSchema<Row> = {
    ...schema,
    filters: [
      { field: 'status', label: 'Status', toggle: 'over' },
      { field: 'status', label: 'Status', toggle: 'ok' },
      { field: 'group', label: 'Gruppe' },
    ],
  };
  const toggle = (name: string) => screen.getByRole('button', { name });

  it('shows a toggle with the count of its rows and no menu for its field', () => {
    renderWithEui(<PlainTable schema={toggleSchema} />);
    expect(toggle('Über Budget (1)')).toHaveAttribute('aria-pressed', 'false');
    expect(toggle('Im Budget (2)')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('button', { name: /^Status/ })).toBeNull();
  });

  it('writes and removes the clause of its value; the toggles of a field combine', () => {
    renderWithEui(<PlainTable schema={toggleSchema} />);
    fireEvent.click(toggle('Über Budget (1)'));
    expect(searchBox()).toHaveValue('status:"über budget"');
    expect(toggle('Über Budget (1)')).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggle('Im Budget (2)'));
    expect(searchBox()).toHaveValue('status:("über budget" ODER "im budget")');
    fireEvent.click(toggle('Über Budget (1)'));
    expect(searchBox()).toHaveValue('status:"im budget"');
  });

  it('counts the rows of the search without the clause of the toggle, and does not show "(0)"', () => {
    renderWithEui(<PlainTable schema={toggleSchema} />);
    type('gruppe:haushalt status:"über budget"');
    expect(toggle('Im Budget (1)')).toBeInTheDocument();
    expect(toggle('Über Budget (1)')).toHaveAttribute('aria-pressed', 'true');
    type('gruppe:auto');
    expect(toggle('Über Budget')).toBeInTheDocument();
  });

  it('is not pressed for a clause that finds a second value', () => {
    renderWithEui(<PlainTable schema={toggleSchema} />);
    type('status:budget');
    expect(toggle('Über Budget (1)')).toHaveAttribute('aria-pressed', 'false');
    expect(toggle('Im Budget (2)')).toHaveAttribute('aria-pressed', 'false');
  });
});
