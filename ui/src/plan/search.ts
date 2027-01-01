// The search of the tables of a plan (spec #451, TB-13): the configuration of the shared toolbar
// for the categories, the accounts and the debts. No EUI component (IM-1): typed configurations and
// one function for the items. src/plan/ProposalView.tsx shows the toolbars. The year grid builds its
// own configuration (`monthGridSearch`).
// Rules: H-28 (a field has the name of its column: the titles come from src/help/terms.ts, as in the
// tables), P-2 (a word without a field searches the category and the group, or the account), FL-9
// (the menu "Gruppe" has the order of the group rows), FL-8 (the date button of the debts), ST-2 (the empty state of a search), V-11.
import { GROUP_ORDER } from '../budget/model';
import { TERMS } from '../help/terms';
import type { ListTexts, SearchColumn, SearchSchema } from '../list/types';
import type { AccountRow, DebtPlanRow, Overview, OverviewRow } from './proposal';

/** The parameter of the address with the search text of "Schulden im Plan" (PG-3). */
export const DEBT_SEARCH_PARAM = 'schulden';

/** The configuration of the toolbar of a table, and the empty state of its search. */
export interface PlanSearch<T> {
  schema: SearchSchema<T>;
  noResults: ListTexts['noResults'];
}

/** One category of the tab "Übersicht" as the search reads it. */
export interface CategoryItem extends OverviewRow {
  /** "Einnahmen", or the group of an expense category. */
  group: string;
}

/** The categories of both tables, in the order of their rows. */
export function categoryItems({ income, expenses }: Pick<Overview, 'income' | 'expenses'>): CategoryItem[] {
  return [
    ...income.rows.map((row) => ({ ...row, group: 'Einnahmen' })),
    ...expenses.groups.flatMap((group) => group.rows.map((row) => ({ ...row, group: group.name }))),
  ];
}

/** The accessible name of the search of the categories. The year grid uses it too (H-18). */
export const CATEGORY_SEARCH_LABEL = 'Kategorien durchsuchen';
export const NO_CATEGORY: ListTexts['noResults'] = {
  title: 'Keine Kategorie gefunden',
  body: 'Die Suche und die Filter lassen keine Kategorie übrig.',
};

const categorySearch = (noun: string): PlanSearch<CategoryItem> => ({
  schema: {
    texts: { singular: 'Kategorie', plural: 'Kategorien', searchPlaceholder: CATEGORY_SEARCH_LABEL },
    columns: [
      { field: 'label', name: 'Kategorie', type: 'text' },
      // The group is a group row of the table, not a column. It is a field of the search.
      { field: 'group', name: 'Gruppe', type: 'text' },
      { field: 'average', name: TERMS.averageOfCategory.term, type: 'wholeAmount' },
      { field: 'budget', name: TERMS.budgetOfCategory.term, type: 'wholeAmount' },
      { field: 'proposal', name: noun, type: 'wholeAmount' },
      { field: 'change', name: TERMS.changeOfProposal.term, type: 'signedAmount' },
    ],
    searchFields: ['label', 'group'],
    filters: [{ field: 'group', label: 'Gruppe', order: GROUP_ORDER }],
  },
  noResults: NO_CATEGORY,
});

/** The search of "Einnahmen" and "Ausgaben" for each noun of the view. */
export const CATEGORY_SEARCH = {
  Vorschlag: categorySearch('Vorschlag'),
  Plan: categorySearch('Plan'),
};

/** The columns "Konto" and "Zinssatz" of both tables of accounts. */
const ACCOUNT_COLUMN = { field: 'name', name: 'Konto', type: 'text' } satisfies SearchColumn<AccountRow & DebtPlanRow>;
const RATE_COLUMN = {
  field: 'ratePercent',
  name: TERMS.interestRate.term,
  type: 'number',
} satisfies SearchColumn<AccountRow & DebtPlanRow>;

/** The search of the table "Konten". */
export const ACCOUNT_SEARCH: PlanSearch<AccountRow> = {
  schema: {
    texts: { singular: 'Konto', plural: 'Konten', searchPlaceholder: 'Konten durchsuchen' },
    columns: [
      ACCOUNT_COLUMN,
      { field: 'balance', name: TERMS.balanceOfPlanAccount.term, type: 'wholeAmount' },
      RATE_COLUMN,
      { field: 'minimumAmount', name: TERMS.minimumPayment.term, type: 'wholeAmount' },
    ],
    searchFields: ['name'],
  },
  noResults: { title: 'Kein Konto gefunden', body: 'Die Suche lässt kein Konto übrig.' },
};

/** The search of the table "Schulden im Plan". `today` is the last booked day of the book: the coming ranges start in its month. */
export const debtSearchOf = (today: string): PlanSearch<DebtPlanRow> => ({
  schema: {
    texts: { singular: 'Schuld', plural: 'Schulden', searchPlaceholder: 'Schulden durchsuchen' },
    columns: [
      ACCOUNT_COLUMN,
      { field: 'balance', name: 'Schuld heute', type: 'wholeAmount' },
      RATE_COLUMN,
      { field: 'interest', name: TERMS.interestInPlan.term, searchName: 'Zinsen', type: 'wholeAmount' },
      { field: 'lastMonth', name: 'Letzte Zahlung', type: 'month' },
    ],
    searchFields: ['name'],
    date: { field: 'lastMonth', direction: 'coming', today },
  },
  noResults: { title: 'Keine Schuld gefunden', body: 'Die Suche und die Filter lassen keine Schuld übrig.' },
});
