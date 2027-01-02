// The search of the pages "Budget > Übersicht" and "Budget > Forecast" (PT-16, spec #132: V16, V19,
// V30, V31): the configuration of the shared toolbar (TB-13) for the categories of a period, and the
// search and the collapsed groups in the URL hash. No EUI component (IM-1): pure functions and typed
// configurations. src/list/TableToolbar.tsx shows the controls, and src/list/filters.ts has the
// rules of the toggles and of the menu.
// Rules: H-28 (a field has the name of its column, in lowercase, without spaces: `kategorie`,
// `gruppe`, `budget`, `ausgegeben`, `eingenommen`, `übrig`, `unterschiedzumbudget`, `status`),
// P-2 (a word without a field searches the category and the group), FL-9 (the toggles "Über Budget"
// and "Ohne Budget" and the menu "Gruppe"), PG-3 (the search and the collapsed groups are in the
// hash: "…&q=gruppe%3Avariabel&zu=Einnahmen,Variabel"), V-11 (the status text of the badge is the
// text of the toggle and of the search). Ticket #206, V5: a period without budget months has a
// search with only the fields of the columns that show (`NO_BUDGET_SEARCH`) and no toggles.
// Spec #454: D22 (both tabs of a page use the same configuration, also the fields of columns that
// only the tab "Zeitraum" shows) and D18 (the tab is in the hash: `parseTab()`, `tabQuery()`; the
// view of the month table is a part of the view state: `parseMonthView()`, `viewQuery()`).
import { SEARCH_PARAM, splitHashQuery } from '../list/hashQuery';
import type { ListFilter, ListTexts, SearchSchema, SearchTexts } from '../list/types';
import type { ForecastRow } from './forecast';
import { GROUP_ORDER, type BudgetStatus, type Period, type PeriodRow } from './model';
import { BUDGET_STATUS } from './overview';
import { periodQuery } from './period';

/** One category as the search reads it: one field for each column of the two tables (H-28). */
export interface CategoryItem {
  account: string;
  label: string;
  group: string;
  budget: number;
  /** "Ausgegeben": the booked amount of an expense category, `null` for income. */
  spent: number | null;
  /** "Eingenommen": the booked amount of an income category, `null` for expenses. */
  received: number | null;
  /** "Übrig" of an expense category, `null` for income. */
  rest: number | null;
  /** "Unterschied zum Budget" of an income category, `null` for expenses. */
  difference: number | null;
  /** `null` for income: it has no status (V3). */
  status: BudgetStatus | null;
}

export function categoryItems(rows: PeriodRow[]): CategoryItem[] {
  return rows.map((row) => {
    const isExpense = row.kind === 'expense';
    return {
      account: row.account,
      label: row.label,
      group: row.group,
      budget: row.budget,
      spent: isExpense ? row.booked : null,
      received: isExpense ? null : row.booked,
      rest: isExpense ? row.rest : null,
      difference: isExpense ? null : row.rest,
      status: row.status,
    };
  });
}

/** The menu "Gruppe". Its options have the order of the group rows, not the alphabetical order. */
const GROUP_FILTER = { field: 'group', label: 'Gruppe', order: GROUP_ORDER } satisfies ListFilter<CategoryItem>;

/** The toggles of the status (V16, V30), then the menu "Gruppe": the order of the filter group. */
const BUDGET_FILTERS = [
  { field: 'status', label: 'Status', toggle: 'over' satisfies BudgetStatus },
  { field: 'status', label: 'Status', toggle: 'none' satisfies BudgetStatus },
  GROUP_FILTER,
] satisfies Array<ListFilter<CategoryItem>>;

/** The texts of the toolbar: the accessible name of the field (H-18) and the count line. */
const CATEGORY_TEXTS: SearchTexts = { singular: 'Kategorie', plural: 'Kategorien', searchPlaceholder: 'Kategorien durchsuchen' };

/** The empty state of a search of both pages (ST-2). */
export const NO_CATEGORY: ListTexts['noResults'] = {
  title: 'Keine Kategorie gefunden',
  body: 'Die Suche und die Filter lassen keine Kategorie übrig.',
};

/** The search configuration of the categories: the columns give the fields (`queryFields`). */
export const CATEGORY_SEARCH: SearchSchema<CategoryItem> = {
  texts: CATEGORY_TEXTS,
  columns: [
    { field: 'label', name: 'Kategorie', type: 'text' },
    // The group is the group row of the tables, not a column. It is a field of the search.
    { field: 'group', name: 'Gruppe', type: 'text' },
    { field: 'budget', name: 'Budget', type: 'wholeAmount' },
    { field: 'spent', name: 'Ausgegeben', type: 'wholeAmount' },
    { field: 'received', name: 'Eingenommen', type: 'wholeAmount' },
    { field: 'rest', name: 'Übrig', type: 'wholeAmount' },
    { field: 'difference', name: 'Unterschied zum Budget', type: 'signedAmount' },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['label', 'group'],
  filters: BUDGET_FILTERS,
  status: { field: 'status', display: 'badge', values: BUDGET_STATUS },
};

/** The fields of the columns of a period without budget months (V5): no budget, no status. */
const NO_BUDGET_COLUMNS = new Set<keyof CategoryItem>(['label', 'group', 'spent', 'received']);

/** The search configuration of a period without budget months (V5): only the fields that show. */
export const NO_BUDGET_SEARCH: SearchSchema<CategoryItem> = {
  ...CATEGORY_SEARCH,
  columns: CATEGORY_SEARCH.columns.filter((column) => NO_BUDGET_COLUMNS.has(column.field as keyof CategoryItem)),
  filters: [GROUP_FILTER],
  status: undefined,
};

/** The search configuration of "Übersicht" for a period with or without budget months. */
export function categorySearch(withBudget: boolean): SearchSchema<CategoryItem> {
  return withBudget ? CATEGORY_SEARCH : NO_BUDGET_SEARCH;
}

// ---- The search of the page "Forecast" (ticket #207, V11, V32) ----
// The fields `kategorie`, `gruppe`, `budget`, `gebucht`, `forecast` and `status` (H-28).

/** One category of "Forecast" as the search reads it. */
export interface ForecastItem {
  account: string;
  label: string;
  group: string;
  budget: number;
  /** "Gebucht". */
  booked: number;
  /** "Forecast". */
  forecast: number;
  /** `null` for income: it has no status (V3). */
  status: BudgetStatus | null;
}

export function forecastItems(rows: ForecastRow[]): ForecastItem[] {
  return rows.map((row) => ({
    account: row.account,
    label: row.label,
    group: row.group,
    budget: row.budget,
    booked: row.booked,
    forecast: row.forecast,
    status: row.status,
  }));
}

/** The search configuration of the categories of "Forecast". See `CATEGORY_SEARCH`. */
export const FORECAST_SEARCH: SearchSchema<ForecastItem> = {
  texts: CATEGORY_TEXTS,
  columns: [
    { field: 'label', name: 'Kategorie', type: 'text' },
    { field: 'group', name: 'Gruppe', type: 'text' },
    { field: 'budget', name: 'Budget', type: 'wholeAmount' },
    { field: 'booked', name: 'Gebucht', type: 'wholeAmount' },
    { field: 'forecast', name: 'Forecast', type: 'wholeAmount' },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['label', 'group'],
  filters: BUDGET_FILTERS,
  status: { field: 'status', display: 'badge', values: BUDGET_STATUS },
};

/** The search configuration of "Forecast" for a period without budget months (V5): no budget, no status. */
export const NO_BUDGET_FORECAST_SEARCH: SearchSchema<ForecastItem> = {
  ...FORECAST_SEARCH,
  columns: FORECAST_SEARCH.columns.filter((column) => column.field !== 'budget' && column.field !== 'status'),
  filters: [GROUP_FILTER],
  status: undefined,
};

/** The search configuration of "Forecast" for a period with or without budget months. */
export function forecastSearch(withBudget: boolean): SearchSchema<ForecastItem> {
  return withBudget ? FORECAST_SEARCH : NO_BUDGET_FORECAST_SEARCH;
}

/** The rows of a page that the search finds. The account is the key of a row and of its item. */
export function matchingRows<R extends { account: string }>(rows: R[], matches: Array<{ account: string }>): R[] {
  const found = new Set(matches.map((item) => item.account));
  return rows.filter((row) => found.has(row.account));
}

// ---- The hash (PG-3) ----

/** The parameter of the collapsed groups: "zu=Einnahmen,Variabel". */
export const COLLAPSED_PARAM = 'zu';

/** The parameter of the view of the month table: "werte=budget" (spec #454, D18). */
export const MONTH_VIEW_PARAM = 'werte';

/**
 * The views of the month table, in their order (spec #454, D6, D17). The id is the value of the
 * hash. "standard" is the first view of a page ("Gebucht" or "Forecast"): it has no parameter.
 */
export const MONTH_VIEWS = ['standard', 'budget', 'unterschied'] as const;

export type MonthView = (typeof MONTH_VIEWS)[number];

export interface ViewState {
  query: string;
  /** The names of the collapsed groups. */
  collapsed: ReadonlySet<string>;
  /** The view of the month table. */
  monthView: MonthView;
}

const paramsOf = (query: string | undefined) => new URLSearchParams((query ?? '').replace(/^\?/, ''));

/** The view of the month table of the query of a hash. Each value that is not "budget" or "unterschied" gives the default view. */
export function parseMonthView(query: string | undefined): MonthView {
  const value = paramsOf(query).get(MONTH_VIEW_PARAM);
  return value === 'budget' || value === 'unterschied' ? value : 'standard';
}

/**
 * The search text, the collapsed groups and the view of the month table of the query of a hash.
 * A name that is no group is left out.
 */
export function parseViewState(query: string | undefined): ViewState {
  const params = paramsOf(query);
  const names = (params.get(COLLAPSED_PARAM) ?? '').split(',');
  return {
    query: splitHashQuery(query ?? '').query,
    collapsed: new Set(GROUP_ORDER.filter((group) => names.includes(group))),
    monthView: parseMonthView(query),
  };
}

/**
 * The query of a hash with the search text, the collapsed groups and the view of the month table.
 * Each other parameter of `base` stays, for example the period "von" and "bis" and the tab. An
 * empty search, no collapsed group and the default view leave out their parameter. The result is
 * "" or starts with "?".
 */
export function viewQuery({ query, collapsed, monthView }: ViewState, base?: string): string {
  const params = paramsOf(base);
  if (query.trim() === '') params.delete(SEARCH_PARAM);
  else params.set(SEARCH_PARAM, query);
  const groups = GROUP_ORDER.filter((group) => collapsed.has(group));
  if (groups.length === 0) params.delete(COLLAPSED_PARAM);
  else params.set(COLLAPSED_PARAM, groups.join(','));
  if (monthView === 'standard') params.delete(MONTH_VIEW_PARAM);
  else params.set(MONTH_VIEW_PARAM, monthView);
  return queryOf(params);
}

/** The query of a hash with a new period, the search text, the collapsed groups and the view (PG-3). */
export function periodViewQuery(period: Period, view: ViewState, base?: string): string {
  return readable(periodQuery(period, viewQuery(view, base)));
}

// ---- The tab (spec #454, D18) ----

/** The parameter of the tab: "tab=zeitraum". The first tab has no parameter. */
export const TAB_PARAM = 'tab';

/** The tabs below the chart, in their order (spec #454, D2). The id is the value of the hash. */
export const BUDGET_TABS = [
  { id: 'monate', label: 'Monate' },
  { id: 'zeitraum', label: 'Zeitraum' },
] as const;

export type BudgetTab = (typeof BUDGET_TABS)[number]['id'];

/** The tab of the query of a hash. Each value that is not "zeitraum" gives the first tab. */
export function parseTab(query: string | undefined): BudgetTab {
  return paramsOf(query).get(TAB_PARAM) === 'zeitraum' ? 'zeitraum' : 'monate';
}

/**
 * The query of a hash with a tab. Each other parameter of `base` stays: the period, the search,
 * the collapsed groups and the view of the month table. The result is "" or starts with "?".
 */
export function tabQuery(tab: BudgetTab, base?: string): string {
  const params = paramsOf(base);
  if (tab === 'monate') params.delete(TAB_PARAM);
  else params.set(TAB_PARAM, tab);
  return queryOf(params);
}

/** The query of a hash for its parameters: "" without a parameter, else it starts with "?". */
function queryOf(params: URLSearchParams): string {
  const text = readable(params.toString());
  return text === '' ? '' : `?${text}`;
}

/** A comma is allowed in the query of a URL: "zu=Einnahmen,Variabel" stays readable. */
function readable(query: string): string {
  return query.replace(/%2C/g, ',');
}
