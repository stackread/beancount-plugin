// The content of the page "Budget > Übersicht" (PT-16, spec #132): the UI texts and the
// `GroupedPeriodTable` configurations: the two tables of the tab "Zeitraum" and the month table of
// the tab "Monate" with its 3 views (spec #454). No EUI component (IM-1): a typed configuration.
// Rules: CR-1, L-3 and V-11 (German (Austria), sentence case, the terms of the glossary:
// "Budget", "Ausgegeben", "Eingenommen", "Übrig", "Unterschied zum
// Budget", "Ohne Budget"), F-3 (income and expenses have their own column titles; amounts are
// positive), F-4 with its exception R9 ("Übrig" has no "+"; "Unterschied zum Budget" has a sign),
// F-7 (a no-break space between a number and its unit), F-10 (the period as "Jänner–Dezember
// 2026"), PG-11, CR-4, E-20 and HS-3 (a status with a text; "Über Budget" has the warning level,
// an icon and a tooltip that tells the next step; a group row shows the count), H-4 to H-6 and Q11
// of spec #450 (each column title with a term has a tooltip with its definition; the texts are in
// src/help/terms.ts, this file holds no definition), L-11.
// The states of ticket #206: V5 and V20 (a period without budget months shows only the booked
// amounts), F-11 (the text line names the budget months when the status uses fewer months than
// the page).
// The age of the last booking (spec #457): D4 and F-8 (the sentence of the page header has the
// long date), D5, H-8 and CR-2 (the title and the accessible name of the information icon), Q16 and
// ST-2 (the popover has no button: the import is in the chat), F-7 and F-13 (the count helper and
// a no-break space between the count and "Tage").
import type { ActivePlan } from '../data/DataSource';
import { formatCount, formatDate, formatLongDate, formatMonth, formatMonthRange, formatShortMonth, NBSP } from '../format';
import { TERMS, tooltipText } from '../help/terms';
import type { StatusValue } from '../list/types';
import type { GroupedPeriodTableConfig, PeriodTableGroup, PeriodValueFormat } from './GroupedPeriodTable';
import type { MonthView } from './search';
import { forecastSum, planEnd, planPeriod, withForecastSums, type ForecastPlan, type ForecastRow } from './forecast';
import {
  euros,
  GROUP_ORDER,
  monthRuns,
  monthsOf,
  periodGroups,
  sumRows,
  type BudgetStatus,
  type IsoMonth,
  type Period,
  type PeriodGroup,
  type PeriodRow,
} from './model';

/** The title of the page. It is also the label of its link in the side menu (V-11). */
export const OVERVIEW_TITLE = 'Übersicht';
export const OVERVIEW_HASH = '#budget/uebersicht';

/** The status of an expense category (V15, V30). The text of each value is plan.md, section 4. */
export const BUDGET_STATUS: Record<BudgetStatus, StatusValue> = {
  in: { label: 'Im Budget', severity: 'good' },
  over: {
    label: 'Über Budget',
    severity: 'warning',
    icon: 'warning',
    tooltip:
      'Über Budget. Frag im Chat nach den Buchungen dieser Kategorie, oder pass das Budget in einem neuen Plan an.',
  },
  none: { label: 'Ohne Budget', severity: 'unknown' },
};

/**
 * The text line under the tables when only some months of the period have budget entries (V20,
 * F-11): "Budget und Status zählen nur die Monate mit Budget: Jänner–Dezember 2027." `null` when
 * each month or no month of the period has budget entries.
 */
export function budgetMonthsText(months: IsoMonth[], periodMonths: number): string | null {
  if (months.length === 0 || months.length === periodMonths) return null;
  return `Budget und Status zählen nur die Monate mit Budget: ${monthRuns(months).map(periodText).join(', ')}.`;
}

/** The sentence of the page header: "Gebucht bis 7. Dezember 2026." The long date of running text (F-8). */
export function bookedUntilText(day: string): string {
  return `Gebucht bis ${formatLongDate(day)}.`;
}

/** The accessible name of the information icon after the sentence of the page header (CR-2). */
export const LAST_BOOKING_LABEL = 'Letzte Buchung anzeigen';

/** The title of the popover of the information icon (H-8). */
export const LAST_BOOKING_TITLE = 'Letzte Buchung';

/** Paragraph 1 of the popover: "Die letzte Buchung ist 6 Tage her.", "1 Tag" for one day (F-7). */
export function lastBookingAgeText(days: number): string {
  return `Die letzte Buchung ist ${formatCount(days)}${NBSP}${days === 1 ? 'Tag' : 'Tage'} her.`;
}

/** Paragraph 2 of the popover. The page has no button for it: the import is in the chat (ST-2). */
export const LAST_BOOKING_IMPORT_TEXT = 'Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell.';

/** "Dezember 2026" for one month, "Jänner–Dezember 2026" for more (F-10). */
export function periodText({ from, to }: Period): string {
  return from === to ? formatMonth(from) : formatMonthRange(from, to);
}

/** The warning of a group row: the count of its categories over the budget, with a tooltip (E-20). */
function groupWarning(group: PeriodGroup): PeriodTableGroup['warning'] {
  if (group.over === 0) return undefined;
  const over = formatCount(group.over);
  const all = formatCount(group.rows.length);
  return {
    label: `${over} über Budget`,
    tooltip:
      group.rows.length === 1
        ? 'Die Kategorie dieser Gruppe ist über dem Budget.'
        : `${over} von ${all} Kategorien dieser Gruppe ${group.over === 1 ? 'ist' : 'sind'} über dem Budget.`,
  };
}

function tableGroups(groups: PeriodGroup[], withBudget: boolean): PeriodTableGroup[] {
  return groups.map((group) => ({
    id: group.group,
    name: group.group,
    sums: withBudget ? [group.budget, group.booked, group.rest] : [group.booked],
    warning: withBudget ? groupWarning(group) : undefined,
    rows: group.rows.map((row) => ({
      id: row.account,
      name: row.label,
      // F-12: the label in the cell, the account in the tooltip.
      nameTooltip: row.account, // ui-standard-ignore: H-4 the tooltip of a row name with the account, not the help of a column title
      values: withBudget ? [row.budget, row.booked, row.rest] : [row.booked],
      status: withBudget ? (row.status ?? undefined) : undefined,
    })),
  }));
}

/** The tooltip of each column title of "Übersicht" (H-4, Q11 of spec #450). */
const HELP = {
  budget: tooltipText(TERMS.budgetOfPeriod),
  spent: tooltipText(TERMS.spentInPeriod),
  remaining: tooltipText(TERMS.remaining),
  received: tooltipText(TERMS.receivedInPeriod),
  difference: tooltipText(TERMS.differenceToBudgetOfIncome),
};

/** The tooltip of each column title of "Forecast" (H-4, V32). */
const FORECAST_HELP = {
  // Spec #453, D5 and D11: "Übersicht" and "Forecast" share the definition of the budget of a period.
  budget: HELP.budget,
  booked: tooltipText(TERMS.bookedInPeriod),
  forecast: tooltipText(TERMS.forecastOfPeriod),
};

const GROUP_TEXTS: GroupedPeriodTableConfig['texts'] = {
  collapseGroup: (name) => `Gruppe ${name} einklappen`,
  expandGroup: (name) => `Gruppe ${name} ausklappen`,
};

export interface OverviewTables {
  /** The table "Einnahmen". `null` without an income category. */
  income: GroupedPeriodTableConfig | null;
  /** The table of the expense groups with the footer "Summe Ausgaben". `null` without an expense category. */
  expenses: GroupedPeriodTableConfig | null;
}

/**
 * The two tables of the page for the rows of a period (V3). Both have 3 amount columns and the
 * space of the status column, so that their columns align. Income rows have no status.
 * `withBudget` false (V5: no month of the period has budget entries): both tables have only the
 * booked amount, "Eingenommen" or "Ausgegeben", and no status column.
 */
export function overviewTables(rows: PeriodRow[], period: Period, withBudget = true): OverviewTables {
  const range = periodText(period);
  const income = periodGroups(rows, 'income');
  const expenses = periodGroups(rows, 'expense');
  const expenseSum = sumRows(rows.filter((row) => row.kind === 'expense'));
  return {
    income:
      income.length === 0
        ? null
        : {
            title: `Einnahmen nach Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns: withBudget
              ? [
                  { id: 'budget', name: 'Budget', format: 'amount', help: HELP.budget },
                  { id: 'booked', name: 'Eingenommen', format: 'amount', help: HELP.received },
                  { id: 'rest', name: 'Unterschied zum Budget', format: 'signed', help: HELP.difference },
                ]
              : [{ id: 'booked', name: 'Eingenommen', format: 'amount', help: HELP.received }],
            groups: tableGroups(income, withBudget),
            statusColumn: withBudget ? 'space' : 'none',
            texts: GROUP_TEXTS,
          },
    expenses:
      expenses.length === 0
        ? null
        : {
            title: `Ausgaben nach Gruppe und Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns: withBudget
              ? [
                  { id: 'budget', name: 'Budget', format: 'amount', help: HELP.budget },
                  { id: 'booked', name: 'Ausgegeben', format: 'amount', help: HELP.spent },
                  // R9: a remaining amount has no "+".
                  { id: 'rest', name: 'Übrig', format: 'amount', help: HELP.remaining },
                ]
              : [{ id: 'booked', name: 'Ausgegeben', format: 'amount', help: HELP.spent }],
            groups: tableGroups(expenses, withBudget),
            ...(withBudget
              ? { statusColumn: 'show' as const, status: { columnName: 'Status', values: BUDGET_STATUS } }
              : { statusColumn: 'none' as const }),
            footer: {
              name: 'Summe Ausgaben',
              sums: withBudget ? [expenseSum.budget, expenseSum.booked, expenseSum.rest] : [expenseSum.booked],
            },
            texts: GROUP_TEXTS,
          },
  };
}

// ---- The month table of the tab "Monate" (spec #454: D2, D4 to D7, D14 to D17, D21) ----
// Rules: F-9 (the short month name), F-7 (a no-break space before the year), F-5 (whole euros),
// PT-16 with its exception to PG-23 (a month with the amount 0 has an empty cell), PG-6 (widths
// in em), V-11 ("Summe" of a category is the number of the tab "Zeitraum"), PG-13 (one table
// with one footer row; D4 is the exception for the footer: it sums the expenses only), F-4 and
// the glossary ("Unterschied zum Budget" is the first value minus the budget, always with its
// sign; it is not "Übrig"), H-35 (the text line of D21 has 2 sentences and only facts of the data).

/** The accessible name of the tabs below the chart of "Übersicht" (D2). */
export const OVERVIEW_TABS_LABEL = 'Tabellen der Übersicht';
/** The accessible name of the tabs below the chart of "Forecast" (D2). */
export const FORECAST_TABS_LABEL = 'Tabellen des Forecasts';

/**
 * The title of a month column (D16): "Jän." when the period is in one year, "Jän. 26" with a
 * no-break space when the period is in more than one year.
 */
export function monthColumnTitle(month: IsoMonth, withYear: boolean): string {
  return withYear ? `${formatShortMonth(month)}${NBSP}${month.slice(2, 4)}` : formatShortMonth(month);
}

/**
 * The value of a month cell for an amount of the model with cents (D14): `null` (an empty cell)
 * for the amount 0, else whole euros. An amount that is not 0 and rounds to 0 gives 0: "0 €".
 */
export function wholeEuros(amount: number): number | null {
  return amount === 0 ? null : euros(amount);
}

/** The legend of the button group that selects the view of the month table (D6). */
export const MONTH_VIEW_LEGEND = 'Werte der Tabelle';

/** One view of the month table: the value that the cells show (D6, D17). The table has one view at a time. */
export interface MonthTableView<R extends PeriodRow = PeriodRow> {
  /** The label of the view in the button group: "Gebucht". */
  label: string;
  /** The start of the caption of the table: "Gebuchte Beträge". */
  caption: string;
  format: PeriodValueFormat;
  /** The value of a category in one month, in whole euros. `null`: the cell is empty (D14). */
  cell: (month: R['months'][number], row: R) => number | null;
  /** The value of the column "Summe" of a category, in whole euros. It is never empty (D15). */
  sum: (row: R) => number;
  /** The text line below the table (D21). Only the view "Unterschied zum Budget" has one. */
  note?: string;
}

/** The 3 views of the month table of a page, by their value of the hash (D6, D17, D18). */
export type MonthTableViews<R extends PeriodRow = PeriodRow> = Record<MonthView, MonthTableView<R>>;

/** The first view of "Übersicht": the booked amount of each month (D6). */
export const BOOKED_VIEW: MonthTableView = {
  label: 'Gebucht',
  caption: 'Gebuchte Beträge',
  format: 'amount',
  cell: (month) => wholeEuros(month.booked),
  sum: (row) => row.booked,
};

/** The first view of "Forecast": the forecast of each month (D17). */
export const FORECAST_VIEW: MonthTableView<ForecastRow> = {
  label: 'Forecast',
  caption: 'Forecast',
  format: 'amount',
  cell: (month) => wholeEuros(month.forecast),
  sum: (row) => row.forecast,
};

const DIFFERENCE = 'Unterschied zum Budget';

/**
 * The 3 views of a page (D6, D17): its first view, "Budget" and "Unterschied zum Budget".
 * `firstOf` gives the amount of the first view in one month, with cents. `term` is the name of
 * that amount in the text line of D21. `budgetMonths` are the budget months of the page.
 */
function monthViews<R extends PeriodRow>(
  first: MonthTableView<R>,
  firstOf: (month: R['months'][number]) => number,
  term: string,
  budgetMonths: IsoMonth[],
): MonthTableViews<R> {
  const withBudget = new Set(budgetMonths);
  return {
    standard: first,
    budget: {
      label: 'Budget',
      caption: 'Budget',
      format: 'amount',
      cell: (month) => wholeEuros(month.budget),
      sum: (row) => row.budget,
    },
    unterschied: {
      label: DIFFERENCE,
      caption: DIFFERENCE,
      format: 'signed',
      // D14: no difference in a month that is no budget month, or when both amounts are 0. Else
      // the rounded first value minus the rounded budget: the cell agrees with the cells of the
      // two other views of the month. `+ 0` removes "−0", as in `sum`.
      cell: (month) =>
        !withBudget.has(month.month) || (firstOf(month) === 0 && month.budget === 0)
          ? null
          : euros(firstOf(month)) - euros(month.budget) + 0,
      // D15: the first value of the budget months, rounded, minus the budget of the period. It
      // counts the same months as the cells and as the status. It is not "Übrig".
      // `+ 0` removes "−0": a subtraction can give the number −0, and −0 + 0 is 0. A group row
      // and the footer add these values, and no cell shows "−0 €".
      sum: (row) =>
        euros(row.months.filter((month) => withBudget.has(month.month)).reduce((total, month) => total + firstOf(month), 0)) - row.budget + 0,
      note: `${DIFFERENCE}: ${term} minus Budget. Ein Wert mit „+“ liegt über dem Budget.`,
    },
  };
}

/** The views of "Übersicht": "Gebucht", "Budget", "Unterschied zum Budget" (D6). */
export function overviewMonthViews(budgetMonths: IsoMonth[]): MonthTableViews {
  return monthViews(BOOKED_VIEW, (month) => month.booked, 'gebucht', budgetMonths);
}

/** The views of "Forecast": "Forecast", "Budget", "Unterschied zum Budget" (D17). */
export function forecastMonthViews(budgetMonths: IsoMonth[]): MonthTableViews<ForecastRow> {
  return monthViews(FORECAST_VIEW, (month) => month.forecast, 'Forecast', budgetMonths);
}

/** The first column of the month table: narrower than on the tab "Zeitraum" (D16). */
const MONTH_TABLE_NAME_WIDTH = '14em';
/** A month column: "−12.345 €" (D16). */
const MONTH_WIDTH = '5.5em';
/** The column "Summe": "−1.234.567 €". */
const MONTH_SUM_WIDTH = '8em';

/**
 * The values of a group row or of the footer (D14, D15): each month adds the rounded cells of
 * its column, and is empty when each cell is empty. "Summe" adds the "Summe" of the rows.
 */
function monthSums(values: Array<Array<number | null>>, columns: number): Array<number | null> {
  return Array.from({ length: columns }, (_, index) => {
    const cells = values.map((row) => row[index]).filter((value) => value !== null);
    return cells.length === 0 ? null : cells.reduce((total, value) => total + value, 0);
  });
}

/**
 * The month table of a page for the rows of a period (D4): the column "Kategorie", one column
 * for each month and the column "Summe". One table for income and expenses: the groups in their
 * fixed order, "Einnahmen" first. The footer "Summe Ausgaben" sums the expense categories only;
 * without one, the table has no footer. No status column and no warning (D5). `null` without a row.
 */
export function monthTable<R extends PeriodRow>(rows: R[], period: Period, view: MonthTableView<R>): GroupedPeriodTableConfig | null {
  if (rows.length === 0) return null;
  const months = monthsOf(period);
  const withYear = period.from.slice(0, 4) !== period.to.slice(0, 4);
  const valuesOf = (row: R): Array<number | null> => [...row.months.map((month) => view.cell(month, row)), view.sum(row)];
  const columns = months.length + 1;
  const expenses = rows.filter((row) => row.kind === 'expense');
  return {
    title: `${view.caption} nach Kategorie und Monat, ${periodText(period)}`,
    rowColumnName: 'Kategorie',
    rowColumnWidth: MONTH_TABLE_NAME_WIDTH,
    compressed: true,
    columns: [
      ...months.map((month) => ({ id: month, name: monthColumnTitle(month, withYear), format: view.format, width: MONTH_WIDTH })),
      { id: 'sum', name: 'Summe', format: view.format, width: MONTH_SUM_WIDTH },
    ],
    groups: GROUP_ORDER.map((group) => rows.filter((row) => row.group === group))
      .filter((groupRows) => groupRows.length > 0)
      .map((groupRows) => {
        const values = groupRows.map(valuesOf);
        return {
          id: groupRows[0].group,
          name: groupRows[0].group,
          sums: monthSums(values, columns),
          rows: groupRows.map((row, index) => ({
            id: row.account,
            name: row.label,
            nameTooltip: row.account, // ui-standard-ignore: H-4 the tooltip of a row name with the account, not the help of a column title
            values: values[index],
          })),
        };
      }),
    statusColumn: 'none',
    footer: expenses.length === 0 ? undefined : { name: 'Summe Ausgaben', sums: monthSums(expenses.map(valuesOf), columns) },
    texts: GROUP_TEXTS,
  };
}

// ---- The page "Forecast" (ticket #207 of spec #132: Q1a, V10, V11, V21 to V23, V26, V32) ----
// Rules: CR-1 and L-1 with the exception for "Forecast" (glossary), V-11 (the column, the field of
// the search, the legend of the chart and the definitions say "Forecast", not "Erwartet"), V-7 and
// A-4 (the block of the plan as a description list), F-8 (dates with the year), F-10 (the months of the plan),
// ST-1 to ST-3 and CR-10 (the empty state without a plan), V20 and V23 (the callouts of
// "Übersicht" that need the plan).

/** The title of the page. It is also the label of its link in the side menu (V25, V27). */
export const FORECAST_TITLE = 'Forecast';
export const FORECAST_HASH = '#budget/forecast';

/**
 * The title of the states without a plan (V23, as spec #134). Their action is `CREATE_PLAN` of
 * src/plan/PlanPages.tsx: the UI has one constant for the label "Plan erstellen" (V-11).
 */
export const NO_PLAN_TITLE = 'Kein Plan aktiv';
/** The body of the empty state of "Forecast" without an active plan (Q1a). */
export const NO_PLAN_FORECAST_TEXT =
  'Der Forecast rechnet mit einem Plan, den du freigegeben hast. Erstell einen Plan und gib ihn frei.';
/** The text of the callout of "Übersicht" without an active plan (V20, V23). */
export const NO_PLAN_OVERVIEW_TEXT = 'Ohne Plan zeigt die Übersicht nur die gebuchten Beträge.';

/** The title of the callout of "Übersicht" when the plan starts after the period (V20). */
export function planLaterTitle(plan: ForecastPlan): string {
  return `Dein Plan gilt ab ${formatMonth(plan.first_month)}`;
}

/** The title of the callout of "Übersicht" when the period starts after the last month of the plan (spec #453, D15). */
export function planEndedTitle(plan: ForecastPlan): string {
  return `Dein Plan galt bis ${formatMonth(planEnd(plan))}`;
}

/**
 * The text of the two callouts of "Übersicht" for a period without a budget month and with an
 * active plan: "Dein Plan gilt ab (Monat)" (the plan starts after the period, V20) and "Dein Plan
 * galt bis (Monat)" (the period starts after the last month of the plan, spec #453, D15).
 */
export function periodWithoutBudgetText(period: Period): string {
  return `Für ${periodText(period)} hat das Haushaltsbuch kein Budget. Die Übersicht zeigt hier nur die gebuchten Beträge.`;
}

// ---- The block of the source of the budget on "Übersicht" (spec #453: D5, D6, D10) ----
// Rules: V-7 and A-4 (a title, a description list and one link that tells what it opens), F-8 (the
// date of the approval with the year), F-10 (one end of a range with "ab"), CR-2 (the link has a
// verb and a noun), H-6a (the title holds no definition).

/** The title of the block when the active plan gives the budget (D5). */
export const BUDGET_SOURCE_PLAN_TITLE = 'Dein Budget kommt aus deinem aktiven Plan';

/** The facts of the block for the active plan (D5): "Plan", "Freigegeben am" and "Gilt". */
export function budgetSourceFacts(
  plan: Pick<ActivePlan, 'name' | 'approved' | 'first_month'>,
): Array<{ title: string; description: string }> {
  return [
    { title: 'Plan', description: plan.name },
    { title: 'Freigegeben am', description: formatDate(plan.approved) },
    { title: 'Gilt', description: `ab ${formatMonth(plan.first_month)}` },
  ];
}

/** The title of the block when no active plan gives the budget of the period (D6, D10). */
export const BUDGET_SOURCE_BOOK_TITLE = 'Dein Budget kommt aus dem Haushaltsbuch';
/** The text of the block when no active plan gives the budget of the period (D6). */
export const BUDGET_SOURCE_BOOK_TEXT = 'Das Haushaltsbuch hat ein Budget, aber keinen aktiven Plan für diesen Zeitraum.';

/** The title of the block of the plan (V26). */
export const PLAN_BASIS_TITLE = 'Grundlage: dein aktiver Plan';
/** The link of the block of the plan to the page "Aktiver Plan" (V26). */
export const VIEW_ACTIVE_PLAN = 'Aktiven Plan ansehen';

/** "Jänner 2027–Juni 2028 (18 Monate)": the months of the plan and their count (F-10, F-7). */
export function planMonthsText(plan: ForecastPlan): string {
  const months = planPeriod(plan);
  const count = monthsOf(months).length;
  return `${periodText(months)} (${formatCount(count)}${NBSP}${count === 1 ? 'Monat' : 'Monate'})`;
}

/**
 * The facts of the block of the plan (V26): "Ziel", "Freigegeben am", "Gilt" and "Forecast ab".
 * `start` is the first month of the expected part; `null` when the plan has ended.
 */
export function planBasisFacts(
  plan: Pick<ActivePlan, 'goal_text' | 'approved'> & ForecastPlan,
  start: IsoMonth | null,
  bookedUntil: string | null,
): Array<{ title: string; description: string }> {
  const after = bookedUntil ? `, nach der letzten Buchung vom ${formatDate(bookedUntil)}` : '';
  return [
    { title: 'Ziel', description: plan.goal_text },
    { title: 'Freigegeben am', description: formatDate(plan.approved) },
    { title: 'Gilt', description: planMonthsText(plan) },
    { title: 'Forecast ab', description: start ? `${formatMonth(start)}${after}` : 'Der Plan ist zu Ende.' },
  ];
}

function forecastTableGroups(rows: ForecastRow[], kind: 'income' | 'expense', withBudget: boolean): PeriodTableGroup[] {
  return withForecastSums(periodGroups(rows, kind)).map((group) => ({
    id: group.group,
    name: group.group,
    sums: withBudget ? [group.budget, group.booked, group.forecast] : [group.booked, group.forecast],
    warning: withBudget ? groupWarning(group) : undefined,
    rows: group.rows.map((row) => ({
      id: row.account,
      name: row.label,
      nameTooltip: row.account, // ui-standard-ignore: H-4 the tooltip of a row name with the account, not the help of a column title
      values: withBudget ? [row.budget, row.booked, row.forecast] : [row.booked, row.forecast],
      status: withBudget ? (row.status ?? undefined) : undefined,
    })),
  }));
}

/**
 * The two tables of "Forecast" (V3, V11, V32): the columns "Budget", "Gebucht", "Forecast" and,
 * for expenses, "Status". Income has the same column titles: each column of this page counts in
 * one direction. `withBudget` false: only "Gebucht" and "Forecast", no status.
 */
export function forecastTables(rows: ForecastRow[], period: Period, withBudget = true): OverviewTables {
  const range = periodText(period);
  const columns: GroupedPeriodTableConfig['columns'] = withBudget
    ? [
        { id: 'budget', name: 'Budget', format: 'amount', help: FORECAST_HELP.budget },
        { id: 'booked', name: 'Gebucht', format: 'amount', help: FORECAST_HELP.booked },
        { id: 'forecast', name: 'Forecast', format: 'amount', help: FORECAST_HELP.forecast },
      ]
    : [
        { id: 'booked', name: 'Gebucht', format: 'amount', help: FORECAST_HELP.booked },
        { id: 'forecast', name: 'Forecast', format: 'amount', help: FORECAST_HELP.forecast },
      ];
  const income = forecastTableGroups(rows, 'income', withBudget);
  const expenses = forecastTableGroups(rows, 'expense', withBudget);
  const expenseRows = rows.filter((row) => row.kind === 'expense');
  const expenseSum = sumRows(expenseRows);
  const expenseForecast = forecastSum(expenseRows);
  return {
    income:
      income.length === 0
        ? null
        : {
            title: `Einnahmen nach Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns,
            groups: income,
            statusColumn: withBudget ? 'space' : 'none',
            texts: GROUP_TEXTS,
          },
    expenses:
      expenses.length === 0
        ? null
        : {
            title: `Ausgaben nach Gruppe und Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns,
            groups: expenses,
            ...(withBudget
              ? { statusColumn: 'show' as const, status: { columnName: 'Status', values: BUDGET_STATUS } }
              : { statusColumn: 'none' as const }),
            footer: {
              name: 'Summe Ausgaben',
              sums: withBudget
                ? [expenseSum.budget, expenseSum.booked, expenseForecast]
                : [expenseSum.booked, expenseForecast],
            },
            texts: GROUP_TEXTS,
          },
  };
}
