import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { titleSize } from '../test/headings';
import { filterOptions } from '../list/filters';
import { renderWithEui } from '../test/renderWithEui';
import { expectDataNote } from '../test/dataNote';
import { QUERY_ERROR_DELAY_MS } from '../list/useQuerySearch';
import { MonthGrid, monthGridSearch, sumRows, type MonthGridCell, type MonthGridConfig, type MonthGridRow } from './MonthGrid';
import { showSyntaxHelp } from '../test/syntaxHelp';

/** 12 cells with the same value; `change` sets single months (1 to 12). */
function months(value: number | null, change: Record<number, MonthGridCell> = {}): MonthGridCell[] {
  return Array.from({ length: 12 }, (_, index) => change[index + 1] ?? { value });
}

const rent: MonthGridRow = { id: 'rent', name: 'Miete', months: months(1150), years: [13800, 13800, 13800, 0] };
const food: MonthGridRow = {
  id: 'food',
  name: 'Lebensmittel',
  months: months(600, {
    3: { value: 671, overBudget: true },
    10: { value: 992, overBudget: true, note: 'Familienfeier mit 20 Gästen' },
    12: { value: null },
  }),
  years: [7263, 7440, 7883, 443],
};
const car: MonthGridRow = { id: 'car', name: 'Auto', months: months(180.4, { 12: { value: null } }), years: [1984.4, 2160, 2164.4, -80] };

function config(change: Partial<MonthGridConfig> = {}): MonthGridConfig {
  return {
    title: 'Ausgaben 2026 je Kategorie und Monat in €: Ausgegeben',
    rowColumnName: 'Kategorie',
    year: 2026,
    runningMonth: 12,
    monthFormat: 'amount',
    overBudgetToggle: true,
    yearColumns: [
      { id: 'booked', name: 'Ausgegeben', format: 'amount', help: 'Ausgegeben: die gebuchten Ausgaben.' },
      { id: 'budget', name: 'Budget', format: 'amount' },
      {
        id: 'expected',
        name: 'Erwartet bis Jahresende',
        format: 'amount',
        searchName: 'erwartet',
        help: 'Erwartet bis Jahresende: der Betrag am Ende des Jahres.',
      },
      { id: 'difference', name: 'Unterschied zum Budget', format: 'signed', searchName: 'unterschied' },
    ],
    groups: [
      { id: 'fixed', name: 'Fixkosten', rows: [rent] },
      { id: 'variable', name: 'Variabel', rows: [food, car] },
    ],
    texts: {
      count: { one: 'Kategorie', other: 'Kategorien' },
      sum: 'Summe',
      overBudget: 'Über Budget',
      withNote: 'Mit Notiz',
      runningMonth: 'laufender Monat',
      explanation: 'Dezember 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.',
      empty: { title: 'Noch keine Kategorien', body: 'Ein Budget entsteht, wenn du einen Plan freigibst.' },
    },
    ...change,
  };
}

/** The text of each cell of the row with this name. Testing Library keeps the no-break space. */
function cellsOf(name: string): string[] {
  const row = screen.getByRole('rowheader', { name }).closest('tr')!;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

const subj = (name: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-test-subj="${name}"]`));
const euro = (text: string): string => `${text} €`;

describe('sumRows', () => {
  it('adds the months and the year columns; a month without a value in each row is null', () => {
    const sums = sumRows([food, car], 4);
    expect(sums.months[0]).toBe(780.4);
    expect(sums.months[9]).toBe(1172.4);
    expect(sums.months[11]).toBeNull();
    expect(sums.years).toEqual([9247.4, 9600, 10047.4, 363]);
  });
});

describe('MonthGrid (PT-13)', () => {
  it('shows the columns: the row name, 12 short months (F-9) and the year columns', () => {
    renderWithEui(<MonthGrid config={config()} />);
    expect(screen.getByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Ausgegeben' })).toBeInTheDocument();
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual([
      'Kategorie',
      'Jän.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.',
      'Dez., laufender Monat',
      'Ausgegeben', 'Budget', 'Erwartet bis Jahresende', 'Unterschied zum Budget',
    ]);
  });

  it('shows a group row with the sums of its rows, in whole euros (PG-13, F-5)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const group = cellsOf('Variabel');
    expect(group[0]).toBe(euro('780'));
    expect(group[2]).toBe(euro('851'));
    // No row of the group has a value in Dezember.
    expect(group[11]).toBe('');
    expect(group.slice(12)).toEqual([euro('9.247'), euro('9.600'), euro('10.047'), `+${euro('363')}`]);
    expect(subj('monthGridGroupRow')).toHaveLength(2);
  });

  it('shows no group row for a group without a name', () => {
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: [rent, food] }] })} />);
    expect(subj('monthGridGroupRow')).toHaveLength(0);
    expect(screen.getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
  });

  it('shows the footer row "Summe" with the sums of all rows (PG-8)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot')!;
    const cells = within(footer as HTMLElement)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells[0]).toBe('Summe');
    expect(cells[1]).toBe(euro('1.930'));
    expect(cells[12]).toBe(euro('1.150'));
    expect(cells.slice(13)).toEqual([euro('23.047'), euro('23.400'), euro('23.847'), `+${euro('363')}`]);
  });

  it('shows the count line and all rows on one page, without pagination (PG-13, CR-9)', () => {
    const many = Array.from({ length: 40 }, (_, index) => ({ ...rent, id: `row-${index}`, name: `Kategorie ${index + 1}` }));
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: many }] })} />);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^40 Kategorien$/);
    expect(screen.getAllByRole('rowheader')).toHaveLength(40);
    expect(document.querySelector('.euiPagination')).toBeNull();
    expect(screen.queryByText(/Zeilen pro Seite/)).not.toBeInTheDocument();
  });

  it('writes the count of one row in the singular', () => {
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: [rent] }] })} />);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^1 Kategorie$/);
  });

  it('marks the running month: a background in the column, a text in its title and a text line (CR-4)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const running = screen.getByRole('columnheader', { name: /^Dez\.\s*, laufender Monat$/ });
    const other = screen.getByRole('columnheader', { name: 'Nov.' });
    expect(running.style.backgroundColor).not.toBe('');
    expect(other.style.backgroundColor).toBe('');
    const row = screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(cells[11].style.backgroundColor).toBe(running.style.backgroundColor);
    expect(cells[10].style.backgroundColor).toBe('');
    expect(screen.getByText('Dezember 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.')).toBeInTheDocument();
    // H-35: the text line has the form of DataNote.
    expect(expectDataNote('monthGridNote')).toHaveTextContent(/^Dezember 2026 ist der laufende Monat\./);
  });

  it('marks no month without a running month', () => {
    renderWithEui(<MonthGrid config={config({ runningMonth: null })} />);
    expect(screen.getByRole('columnheader', { name: 'Dez.' }).style.backgroundColor).toBe('');
  });

  it('aligns amounts right, with tabular numerals and without a line break (PG-4, PG-5, PG-7)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    /** EUI writes the alignment of a cell into the class of its content element. */
    const isRight = (cell: HTMLElement) => /-right/.test(cell.querySelector('.euiTableCellContent')!.className);
    const footer = document.querySelector('tfoot') as HTMLElement;
    // A category row, a group row and the footer row.
    const rows = [
      screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!,
      screen.getByRole('rowheader', { name: 'Fixkosten' }).closest('tr')!,
      footer.querySelector('tr')!,
    ];
    for (const row of rows) {
      const cells = within(row).getAllByRole('cell').filter((cell) => cell.textContent !== 'Summe');
      expect(cells).toHaveLength(16);
      for (const cell of cells) {
        expect(isRight(cell)).toBe(true);
        const amount = within(cell).getByText(/€/);
        // EUI utility classes (IM-2): tabular numerals and no line break.
        expect(amount).toHaveClass('eui-textNumber', 'eui-textNoWrap');
      }
    }
    expect(isRight(screen.getByRole('rowheader', { name: 'Miete' }))).toBe(false);
    expect(isRight(within(footer).getByText('Summe').closest('td')!)).toBe(false);
  });

  it('shows the sums bold with <strong>: the group row and the footer row', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot') as HTMLElement;
    expect(within(footer).getByText('Summe').tagName).toBe('STRONG');
    expect(screen.getByText('Fixkosten').tagName).toBe('STRONG');
    const groupRow = screen.getByRole('rowheader', { name: 'Fixkosten' }).closest('tr')!;
    for (const cell of within(groupRow).getAllByRole('cell')) {
      expect(within(cell).getByText(/€/).tagName).toBe('STRONG');
    }
    const row = screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!;
    expect(within(within(row).getAllByRole('cell')[0]).getByText(/€/).tagName).toBe('SPAN');
  });

  it('keeps the sticky first column above the icons that scroll under it', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot') as HTMLElement;
    const sticky = [
      screen.getAllByRole('columnheader')[0],
      screen.getByRole('rowheader', { name: 'Miete' }),
      screen.getByRole('rowheader', { name: 'Fixkosten' }),
      within(footer).getByText('Summe').closest('td')!,
    ];
    for (const cell of sticky) expect(cell.style.zIndex).toBe('1');
  });

  it('formats a signed column and signed months with formatSignedAmount (F-4)', () => {
    renderWithEui(<MonthGrid config={config({ monthFormat: 'signed' })} />);
    const cells = cellsOf('Auto');
    expect(cells[0]).toBe(`+${euro('180')}`);
    expect(cells[15]).toBe(`−${euro('80')}`);
    expect(cellsOf('Miete')[15]).toBe(`±${euro('0')}`);
  });

  it('gives the icons "Über Budget" and "Mit Notiz" an accessible text (A-2, CR-4)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const row = screen.getByRole('rowheader', { name: 'Lebensmittel' }).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(within(cells[2]).getByLabelText('Über Budget')).toBeInTheDocument();
    expect(within(cells[9]).getByLabelText('Über Budget')).toBeInTheDocument();
    expect(within(cells[9]).getByLabelText('Mit Notiz')).toBeInTheDocument();
    expect(within(cells[0]).queryByLabelText('Über Budget')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Über Budget')).toHaveLength(2);
    expect(screen.getAllByLabelText('Mit Notiz')).toHaveLength(1);
  });

  it('shows the note in a tooltip on a focusable element (H-4)', async () => {
    const user = userEvent.setup();
    renderWithEui(<MonthGrid config={config()} />);
    const icon = screen.getByLabelText('Mit Notiz');
    expect(icon).toHaveAttribute('tabindex', '0');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    // Wrap the focus in act. The focus opens the tooltip of EUI and changes its state.
    act(() => icon.focus());
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Familienfeier mit 20 Gästen');
    expect(icon).toHaveAccessibleDescription('Familienfeier mit 20 Gästen');
    await user.tab();
    const over = screen.getAllByLabelText('Über Budget');
    expect(over[0]).toHaveAttribute('tabindex', '0');
  });

  it('shows a help icon in the primary color directly after the title of a year column with `help` (H-4, PG-5)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const icons = screen.getAllByRole('button', { name: /^Erklärung zu / });
    expect(icons.map((icon) => icon.getAttribute('aria-label'))).toEqual([
      'Erklärung zu Ausgegeben',
      'Erklärung zu Erwartet bis Jahresende',
    ]);
    // The question mark is the default icon of `tooltipProps` (components/tables/custom/).
    for (const icon of icons) expect(icon.getAttribute('class')).toMatch(/-primary/);
    // The icon is in the header cell of its column, after the title.
    const header = screen.getByRole('columnheader', { name: /^Ausgegeben/ });
    const title = within(header).getByText('Ausgegeben');
    expect(title.compareDocumentPosition(within(header).getByRole('button')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // A column without `help` has no icon.
    expect(within(screen.getByRole('columnheader', { name: 'Budget' })).queryByRole('button')).not.toBeInTheDocument();
  });

  it('reaches each help icon with the keyboard and shows the definition in a tooltip (PG-12, A-2, A-11)', async () => {
    const user = userEvent.setup();
    const { texts } = config();
    // Without the icons of the months, the Tab key goes from one help icon to the next.
    const plain = (row: MonthGridRow): MonthGridRow => ({ ...row, months: row.months.map((cell) => ({ value: cell.value })) });
    renderWithEui(<MonthGrid config={config({ texts, groups: [{ id: 'all', rows: [rent, food, car].map(plain) }] })} />);
    const [spent, expected] = screen.getAllByRole('button', { name: /^Erklärung zu / });
    expect(spent).toHaveAttribute('tabindex', '0');
    expect(expected).toHaveAttribute('tabindex', '0');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    await user.tab();
    expect(spent).toHaveFocus();
    expect(spent).toHaveAccessibleName('Erklärung zu Ausgegeben');
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Ausgegeben: die gebuchten Ausgaben.');
    expect(spent).toHaveAccessibleDescription('Ausgegeben: die gebuchten Ausgaben.');
    await user.tab();
    expect(expected).toHaveFocus();
    expect(expected).toHaveAccessibleName('Erklärung zu Erwartet bis Jahresende');
  });

  it('has no link "Begriffe" or "Begriffe anzeigen" (Q11 of spec #450)', () => {
    renderWithEui(<MonthGrid config={config()} controls={<button type="button">Ansicht wählen</button>} />);
    expect(screen.getByRole('button', { name: 'Ansicht wählen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Begriffe/ })).not.toBeInTheDocument();
  });

  it('shows the empty state in place of the table without rows (ST-1)', () => {
    renderWithEui(<MonthGrid config={config({ groups: [] })} />);
    // PG-17, PG-20: 16 px, and h2 as the first heading in a tab.
    expect(titleSize(screen.getByRole('heading', { name: 'Noch keine Kategorien', level: 2 }))).toBe('xs');
    expect(screen.getByText('Ein Budget entsteht, wenn du einen Plan freigibst.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('takes the heading level of the empty state from the caller (PG-21)', () => {
    renderWithEui(<MonthGrid config={config({ groups: [] })} emptyTitleLevel={3} />);
    expect(screen.getByRole('heading', { name: 'Noch keine Kategorien', level: 3 })).toBeInTheDocument();
  });
});

/** The grid with the search text in the state of a page, as ReportPage keeps it in the hash. */
function SearchGrid({ start = '', grid = config(), onQuery }: { start?: string; grid?: MonthGridConfig; onQuery?: (text: string) => void }) {
  const [query, setQuery] = useState(start);
  return (
    <MonthGrid
      config={grid}
      controls={<button type="button">Ansicht wählen</button>}
      search={{
        label: 'Kategorien durchsuchen',
        noResults: { title: 'Keine Kategorie gefunden', body: 'Keine Kategorie passt zur Suche.' },
        query,
        onQueryChange: (text) => {
          setQuery(text);
          onQuery?.(text);
        },
      }}
    />
  );
}

const searchBox = () => screen.getByRole('combobox', { name: 'Kategorien durchsuchen' });
const typeSearch = (text: string) => fireEvent.change(searchBox(), { target: { value: text } });
const rowNames = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent);
const footerCells = () =>
  within(document.querySelector('tfoot') as HTMLElement)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('monthGridSearch (spec #247 Q3, Q5)', () => {
  it('gives the fields kategorie, the year columns with short names, gruppe and status', () => {
    const { schema, items } = monthGridSearch(config());
    expect(schema.columns.map((column) => column.searchName ?? column.name.toLowerCase())).toEqual([
      'kategorie',
      'ausgegeben',
      'budget',
      'erwartet',
      'unterschied',
    ]);
    expect(schema.filters?.map((filter) => filter.label)).toEqual(['Status', 'Gruppe']);
    expect(schema.searchFields).toEqual(['name']);
    expect(items.map((item) => item.status)).toEqual(['', 'over', '']);
    expect(items[1]).toMatchObject({ name: 'Lebensmittel', group: 'Variabel', year_difference: 443 });
  });

  it('gives the groups of the filter in the order of the group rows (FL-9)', () => {
    const grid = config();
    grid.groups = [...grid.groups].reverse();
    const { schema, items } = monthGridSearch(grid);
    const filter = schema.filters!.find((item) => item.label === 'Gruppe')!;
    expect(filterOptions(schema, filter, items).map((option) => option.label)).toEqual(['Variabel', 'Fixkosten']);
  });

  it('has no group filter with 1 named group and no status filter without a budget (V-8)', () => {
    const plain = (row: MonthGridRow): MonthGridRow => ({ ...row, months: row.months.map((cell) => ({ value: cell.value })) });
    const { schema } = monthGridSearch(
      config({ overBudgetToggle: false, groups: [{ id: 'all', rows: [rent, food, car].map(plain) }] }),
    );
    expect(schema.filters).toEqual([]);
    expect(schema.status).toBeUndefined();
  });
});

describe('MonthGrid with the search toolbar (TB-13, spec #247)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the toolbar: the controls at the left, the search field, the filters and "Spalten auswählen", without a link "Begriffe anzeigen"', () => {
    renderWithEui(<SearchGrid />);
    expect(screen.getByRole('button', { name: 'Ansicht wählen' })).toBeInTheDocument();
    expect(searchBox()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Gruppe/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Über Budget (1)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spalten auswählen' })).toBeInTheDocument();
    // Q11 of spec #450: the definitions are tooltips at the column titles.
    expect(screen.queryByRole('button', { name: /^Begriffe/ })).not.toBeInTheDocument();
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^3 Kategorien$/);
  });

  // TB-13: "Spalten auswählen" shows when the user can hide a column. The last year column stays
  // (Q6), so a grid with 1 year column has no column to hide (ticket #704 of spec #453).
  it('has no "Spalten auswählen" for a grid with 1 year column; the search stays', () => {
    const oneYear = (row: MonthGridRow): MonthGridRow => ({ ...row, years: row.years.slice(0, 1) });
    const base = config();
    const grid = config({
      yearColumns: base.yearColumns.slice(0, 1),
      groups: base.groups.map((group) => ({ ...group, rows: group.rows.map(oneYear) })),
    });
    renderWithEui(<SearchGrid grid={grid} />);
    expect(screen.queryByRole('button', { name: 'Spalten auswählen' })).not.toBeInTheDocument();
    expect(searchBox()).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent).slice(13)).toEqual(['Ausgegeben']);
    expect(cellsOf('Lebensmittel').slice(12)).toEqual([euro('7.263')]);
  });

  it('shows only the matching rows with their group rows; the sums add only these rows (Q7)', () => {
    const onQuery = vi.fn();
    renderWithEui(<SearchGrid onQuery={onQuery} />);
    typeSearch('unterschied>0');
    expect(onQuery).toHaveBeenLastCalledWith('unterschied>0');
    expect(rowNames()).toEqual(['Variabel', 'Lebensmittel']);
    expect(cellsOf('Variabel').slice(12)).toEqual(cellsOf('Lebensmittel').slice(12));
    expect(footerCells()[1]).toBe(euro('600'));
    expect(footerCells().slice(13)).toEqual([euro('7.263'), euro('7.440'), euro('7.883'), `+${euro('443')}`]);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^1 von 3 Kategorien$/);
  });

  it('searches the row name with a word without a field', () => {
    renderWithEui(<SearchGrid start="miet" />);
    expect(rowNames()).toEqual(['Fixkosten', 'Miete']);
    expect(searchBox()).toHaveValue('miet');
  });

  it('writes the clause of the toggle "Über Budget (1)" into the search text and removes it (FL-9)', async () => {
    const user = userEvent.setup();
    renderWithEui(<SearchGrid />);
    const toggle = screen.getByRole('button', { name: 'Über Budget (1)' });
    await user.click(toggle);
    expect(searchBox()).toHaveValue('status:"über budget"');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(rowNames()).toEqual(['Variabel', 'Lebensmittel']);
    await user.click(toggle);
    expect(searchBox()).toHaveValue('');
  });

  it('counts the toggle on the search without its clause, and does not show "(0)" (FL-9)', () => {
    renderWithEui(<SearchGrid />);
    typeSearch('gruppe:fixkosten status:"über budget"');
    expect(screen.getByRole('button', { name: 'Über Budget' })).toHaveAttribute('aria-pressed', 'true');
    typeSearch('lebens');
    expect(screen.getByRole('button', { name: 'Über Budget (1)' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows "Filter zurücksetzen" in the count line only with a search text (TB-2)', async () => {
    const user = userEvent.setup();
    renderWithEui(<SearchGrid />);
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();
    typeSearch('lebens');
    const reset = screen.getByRole('button', { name: 'Filter zurücksetzen' });
    expect(subj('monthGridCount')[0].closest('.euiFlexGroup')).toContainElement(reset);
    await user.click(reset);
    expect(searchBox()).toHaveValue('');
  });

  it('writes the clause of the filter "Gruppe" into the search text (FL-9)', async () => {
    const user = userEvent.setup();
    renderWithEui(<SearchGrid />);
    await user.click(screen.getByRole('button', { name: /^Gruppe/ }));
    await user.click(await screen.findByRole('option', { name: /Fixkosten/ }));
    expect(searchBox()).toHaveValue('gruppe:fixkosten');
    expect(rowNames()).toEqual(['Fixkosten', 'Miete']);
  });

  it('hides a year column with its header, cells and sums; 1 year column stays (Q6)', async () => {
    const user = userEvent.setup();
    renderWithEui(<SearchGrid />);
    await user.click(screen.getByRole('button', { name: 'Spalten auswählen' }));
    const list = await screen.findByRole('listbox', { name: 'Spalten auswählen' });
    expect(within(list).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Ausgegeben',
      'Budget',
      'Erwartet bis Jahresende',
      'Unterschied zum Budget',
    ]);
    await user.click(within(list).getByRole('option', { name: /Erwartet bis Jahresende/ }));
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers.slice(13)).toEqual(['Ausgegeben', 'Budget', 'Unterschied zum Budget']);
    expect(cellsOf('Lebensmittel').slice(12)).toEqual([euro('7.263'), euro('7.440'), `+${euro('443')}`]);
    expect(cellsOf('Variabel')).toHaveLength(15);
    expect(footerCells().slice(13)).toEqual([euro('23.047'), euro('23.400'), `+${euro('363')}`]);
    // The last visible year column stays.
    for (const name of [/^Ausgegeben/, /^Budget/, /^Unterschied zum Budget/]) {
      await user.click(within(list).getByRole('option', { name }));
    }
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent).slice(13)).toEqual(['Unterschied zum Budget']);
  });

  it('shows the error under the field after a pause and keeps the last valid result (E-17, FL-9)', () => {
    vi.useFakeTimers();
    renderWithEui(<SearchGrid />);
    const live = screen.getAllByRole('status')[0].parentElement!;
    expect(live).toHaveTextContent('');
    typeSearch('unterschied>0');
    typeSearch('budget>');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS - 1);
    });
    expect(document.querySelector('.euiFormErrorText')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    const error = document.querySelector('.euiFormErrorText')!;
    expect(error).toHaveTextContent('Nach „budget>“ fehlt ein Wert.');
    expect(live).toHaveTextContent(/^Nach „budget>“ fehlt ein Wert\. Gib einen Wert ein oder lösch „budget>“\.$/);
    expect(rowNames()).toEqual(['Variabel', 'Lebensmittel']);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^1 von 3 Kategorien, Ergebnis der letzten gültigen Suche$/);
  });

  it('opens the reference "Suchsyntax der Kategorien" with the fields of the grid (H-22)', async () => {
    renderWithEui(<SearchGrid />);
    showSyntaxHelp(searchBox());
    const flyout = await screen.findByRole('heading', { name: 'Suchsyntax der Kategorien' });
    const reference = flyout.closest('.euiFlyout') as HTMLElement;
    const fields = within(reference)
      .getAllByRole('term')
      .map((term) => term.textContent);
    expect(fields).toEqual(expect.arrayContaining(['kategorie', 'ausgegeben', 'budget', 'erwartet', 'unterschied', 'gruppe', 'status']));
  });

  it('shows the empty state "Keine Kategorie gefunden" with "Filter zurücksetzen" (ST-2)', async () => {
    const user = userEvent.setup();
    renderWithEui(<SearchGrid start="nichts" />);
    expect(screen.getByRole('heading', { name: 'Keine Kategorie gefunden' })).toBeInTheDocument();
    expect(screen.getByText('Keine Kategorie passt zur Suche.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const resets = screen.getAllByRole('button', { name: 'Filter zurücksetzen' });
    await user.click(resets[resets.length - 1]);
    expect(searchBox()).toHaveValue('');
    expect(rowNames()).toHaveLength(5);
  });

  it('keeps the first-use empty state without the toolbar for a grid without rows (ST-1)', () => {
    renderWithEui(<SearchGrid grid={config({ groups: [] })} />);
    expect(screen.getByRole('heading', { name: 'Noch keine Kategorien' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ansicht wählen' })).toBeInTheDocument();
  });
});
