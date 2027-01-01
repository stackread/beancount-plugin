// The MonthGrid configuration (PT-13) of the tabs "Ausgaben" and "Einnahmen": one row for each
// category, the 12 months and 4 year columns. EUI pages (CR-15, IM-1): none here; see
// src/grid/MonthGrid.tsx.
// Rules: PG-3 (the view of the button group is in the hash), PG-9 and C-7 (categories by the
// amount of the year, the largest first), PG-13 (group rows, footer, count line), F-4 and F-5
// (signed whole euros for a difference), F-10 (periods in full), H-4 to H-6 and Q11 of spec #450
// (each year column has its definition in a tooltip; the text is in src/help/terms.ts), CR-4 and
// A-2 (texts of the icons and of the running month),
// ST-1 and ST-2 (empty state: the action is only in the chat; "No results" of the search), H-18
// (the name of the search field), H-28
// (short field names of the long year columns), V-11 and the glossary (Ausgegeben,
// Eingenommen, Budget, Erwartet bis Jahresende, Unterschied zum Budget, Notiz, Kategorie).
import { formatMonth } from '../format';
import type { MonthGridCell, MonthGridConfig, MonthGridGroup, MonthGridRow, MonthGridYearColumn } from '../grid/MonthGrid';
import { TERMS, tooltipText } from '../help/terms';
import { hasBudget, runningMonth, type CategoryRow, type MonthCell } from './model';
import type { Book, CategoryGroup, CategoryKind } from './types';

/** The values of the month cells. `booked`: "Ausgegeben" or "Eingenommen". */
export type GridView = 'booked' | 'budget' | 'difference';

/**
 * The UI words of the two kinds (glossary). `bookedTerm` and `expectedTerm`: the definitions of
 * the year columns whose text depends on the kind (src/help/terms.ts).
 */
const WORDS = {
  expense: {
    measure: 'Ausgaben',
    booked: 'Ausgegeben',
    bookedPath: 'ausgegeben',
    bookedTerm: TERMS.spentInYear,
    expectedTerm: TERMS.expectedYearEndOfExpenses,
  },
  income: {
    measure: 'Einnahmen',
    booked: 'Eingenommen',
    bookedPath: 'eingenommen',
    bookedTerm: TERMS.receivedInYear,
    expectedTerm: TERMS.expectedYearEndOfIncome,
  },
} as const;

export const BUDGET_LABEL = 'Budget';
export const DIFFERENCE_LABEL = 'Unterschied';
export const EXPECTED_YEAR_END_LABEL = 'Erwartet bis Jahresende';
export const DIFFERENCE_TO_BUDGET_LABEL = 'Unterschied zum Budget';

/**
 * The title of the two states of a year without a budget (V-11): the callout of the page and the
 * empty state of the tab "Unterschiede".
 */
export const NO_BUDGET_TITLE = 'Noch kein Budget';
/**
 * How a book gets a budget (spec #453, D13): only an approved plan writes budget entries. The
 * two states of a year without a budget share the sentence (V-11).
 */
export const BUDGET_FROM_PLAN_TEXT = 'Ein Budget entsteht, wenn du einen Plan freigibst.';

/** The texts of the search of the grid (TB-13, H-18, ST-2). */
export const GRID_SEARCH_TEXTS = {
  label: 'Kategorien durchsuchen',
  noResults: { title: 'Keine Kategorie gefunden', body: 'Keine Kategorie passt zur Suche.' },
} as const;

/**
 * The views in the order of the button group, with the label and the part of the hash.
 * `withBudget` false (a year without a budget, `hasBudget()`): only the view of the booked amount.
 */
export function gridViews(kind: CategoryKind, withBudget = true): Array<{ id: GridView; label: string; path: string }> {
  const booked = { id: 'booked' as const, label: WORDS[kind].booked, path: WORDS[kind].bookedPath };
  if (!withBudget) return [booked];
  return [
    booked,
    { id: 'budget', label: BUDGET_LABEL, path: 'budget' },
    { id: 'difference', label: DIFFERENCE_LABEL, path: 'unterschied' },
  ];
}

/** "unterschied" → `difference`. An unknown or a missing part gives `booked`. */
export function parseGridView(path?: string): GridView {
  if (path === 'budget') return 'budget';
  if (path === 'unterschied') return 'difference';
  return 'booked';
}

/** The part of the hash of a view. The view `booked` is the default and has no part (PG-3). */
export function gridViewPath(kind: CategoryKind, view: GridView): string | undefined {
  return view === 'booked' ? undefined : gridViews(kind).find((item) => item.id === view)!.path;
}

/** The groups of the expenses in their order (plan of spec #73, section 3). */
const EXPENSE_GROUPS: CategoryGroup[] = ['Fixkosten', 'Variabel', 'Sparen und Kredit'];

/** PG-9, C-7: the largest booked amount of the year first, then the largest budget, then the name. */
function byYearAmount(a: CategoryRow, b: CategoryRow): number {
  return b.spent - a.spent || b.budget - a.budget || a.category.label.localeCompare(b.category.label, 'de');
}

const key = (account: string, month: number): string => `${account}|${month}`;

/**
 * The configuration of the grid of one tab. `rows` are the rows of the kind (`categoryRows()`).
 * A future month has no value in the views `booked` and `difference`. The arrow "Über Budget" is
 * on a month of an expense category in the view `booked`, when the booked amount in whole euros
 * is larger than the budget and the tab has a budget. A note shows in the views `booked` and
 * `difference`.
 * A year without a budget (`hasBudget()` of the book is false, ticket #704 of spec #453) has only
 * the view `booked` and only the year column of the booked amount: each other `view` gives the
 * configuration of `booked`.
 */
export function monthGridConfig(book: Book, kind: CategoryKind, rows: CategoryRow[], wantedView: GridView): MonthGridConfig {
  const words = WORDS[kind];
  const running = runningMonth(book);
  const yearHasBudget = hasBudget(book);
  const view: GridView = yearHasBudget ? wantedView : 'booked';
  const withBudget = rows.some((row) => row.budget > 0);
  const notes = new Map(book.notes.map((note) => [key(note.account, note.month), note.text]));

  const monthCell = (row: CategoryRow, cell: MonthCell): MonthGridCell => {
    if (view === 'budget') return { value: cell.budget };
    if (cell.state === 'future') return { value: null };
    const note = notes.get(key(row.category.account, cell.month));
    if (view === 'difference') return { value: cell.difference, note };
    const overBudget = kind === 'expense' && withBudget && Math.round(cell.spent) > Math.round(cell.budget);
    return { value: cell.spent, note, overBudget };
  };
  const gridRow = (row: CategoryRow): MonthGridRow => ({
    id: row.category.account,
    name: row.category.label,
    months: row.months.map((cell) => monthCell(row, cell)),
    years: yearHasBudget ? [row.spent, row.budget, row.expectedYearEnd, row.difference] : [row.spent],
  });

  const sorted = [...rows].sort(byYearAmount);
  let groups: MonthGridGroup[];
  if (kind === 'income') {
    // The income has one group, so it has no group row.
    groups = [{ id: 'income', rows: sorted.map(gridRow) }];
  } else {
    const names = [...EXPENSE_GROUPS, ...sorted.map((row) => row.category.group)].filter(
      (name, index, all) => all.indexOf(name) === index,
    );
    groups = names
      .map((name) => ({
        id: name,
        name,
        rows: sorted.filter((row) => row.category.group === name).map(gridRow),
      }))
      .filter((group) => group.rows.length > 0);
  }

  // Only the cells of this view have the arrow "Über Budget".
  const hasArrows = kind === 'expense' && view === 'booked' && withBudget;
  const viewLabel = gridViews(kind).find((item) => item.id === view)!.label;
  const bookedColumn: MonthGridYearColumn = {
    id: 'booked',
    name: words.booked,
    format: 'amount',
    help: tooltipText(words.bookedTerm),
  };
  return {
    title: `${words.measure} ${book.year} je Kategorie und Monat in €: ${viewLabel}`,
    rowColumnName: 'Kategorie',
    year: book.year,
    runningMonth: running,
    monthFormat: view === 'difference' ? 'signed' : 'amount',
    // H-4 to H-6, Q11 of spec #450: each year column has its definition in a tooltip. The view
    // buttons take no icon: the year column of the selected view has the definition of its term.
    yearColumns: !yearHasBudget
      ? [bookedColumn]
      : [
          bookedColumn,
          { id: 'budget', name: BUDGET_LABEL, format: 'amount', help: tooltipText(TERMS.budgetOfYear) },
          // Short field names of the long titles in the search syntax (H-28, spec #247 Q11).
          {
            id: 'expected',
            name: EXPECTED_YEAR_END_LABEL,
            format: 'amount',
            searchName: 'erwartet',
            help: tooltipText(words.expectedTerm),
          },
          {
            id: 'difference',
            name: DIFFERENCE_TO_BUDGET_LABEL,
            format: 'signed',
            searchName: 'unterschied',
            help: tooltipText(TERMS.differenceToBudgetOfYear),
          },
        ],
    overBudgetToggle: hasArrows,
    groups,
    texts: {
      count: { one: 'Kategorie', other: 'Kategorien' },
      sum: 'Summe',
      overBudget: 'Über Budget',
      withNote: 'Mit Notiz',
      runningMonth: 'laufender Monat',
      explanation:
        running === null
          ? undefined
          : `${formatMonth(`${book.year}-${String(running).padStart(2, '0')}`)} ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.`,
      empty: {
        title: 'Noch keine Kategorien',
        body: 'Importiere im Chat einen Kontoauszug. Dann zeigt die Tabelle deine Kategorien.',
      },
    },
  };
}
