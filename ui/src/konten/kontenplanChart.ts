// The TimeChart configuration (PT-12) of the page "Ist" (ticket #173; spec #459 moved the chart
// from "Kontenplan" to "Ist"): one line for each row directly below the selection, the 5 with the
// largest values. A selected row without rows below it has one line. A selection of more rows is
// a group with these rows below it (accountSelection.ts). Without a selection, the lines are the
// rows of the group "Konten". An account shows its balance at the end of each month, a category
// its amount of each month.
// Spec #456 (D2, D4, D5): the balances are the month ends of the export of the book
// (`AccountNode.monthEnds`), so a row with securities has a line. A row with an unknown month in
// the period has no line. The entries give only the amounts of a category.
// No EUI component (IM-1): a pure function; KontenplanPage.tsx shows the chart. EUI pages (CR-15):
// none here; see src/chart/TimeChart.tsx.
// Rules: C-3 and C-4 (a time series as lines: the months of a period, small changes), C-5 (no
// stacked lines), BU-1 and D-26 (5 lines at maximum), D-7 (the title tells the measure, the unit,
// the period and the split, and "die 5 größten …" when the chart does not show each row), D-17
// (TimeChart shows the legend from 2 lines), D-31 and D-33 (TimeChart gives the title as the
// accessible name; the description tells the main message), F-5 (whole euros in the description),
// F-8 and F-10 (dates and periods through format.ts), V-11 and the glossary ("Saldo", "Betrag").
import type { TimeChartProps, TimeSeries } from '../chart/TimeChart';
import type { Period } from '../budget/model';
import { monthsOf } from '../budget/model';
import { periodText } from '../budget/overview';
import { formatCount, formatDate, formatMonth, formatWholeAmount } from '../format';
import type { Entry } from '../report/types';
import { ACCOUNTS_GROUP, balanceAtMonthEnd, categoryMonthAmount, lastDayOfMonth, type AccountNode } from './accountTree';

/** The most lines in the chart (BU-1, D-26). */
export const MAX_LINES = 5;
/** The most names of rows without a line in the text line (D6). */
const MAX_NAMES = 3;

export type KontenplanChartConfig = Pick<TimeChartProps, 'title' | 'description' | 'series' | 'unit' | 'explanation'>;

export interface KontenplanChartInput {
  /** The whole tree of `accountTree()`. */
  tree: readonly AccountNode[];
  /** The selected row, or `undefined` without a selection. */
  selected?: AccountNode;
  /** Each entry of the book: the amounts of a category. */
  entries: readonly Entry[];
  period: Period;
  /** The ISO date of the last booked day. */
  today: string;
}

interface Line {
  node: AccountNode;
  values: number[];
  /** The value that orders the lines: the last balance, or the sum of the amounts. */
  size: number;
}

/** The rows of the chart: the row that gives them, the lines with data and the rows without a line. */
interface ChartRows {
  base: AccountNode;
  months: ReturnType<typeof monthsOf>;
  /** Each line with a value that is not 0, in the order of the tree. */
  withData: Line[];
  /** Each row with an unknown month in the period: it has no line (D5). */
  unknown: AccountNode[];
}

/** The rows of the chart, or `null` for a period of 1 month (C-3) or a tree without accounts. */
function chartRows({ tree, selected, entries, period, today }: KontenplanChartInput): ChartRows | null {
  const months = monthsOf(period);
  if (months.length < 2) return null;
  const base = selected ?? tree.find((node) => node.id === ACCOUNTS_GROUP);
  if (!base) return null;
  const isCategory = base.isCategory;
  const candidates = base.children.length > 0 ? base.children : [base];

  const lines: Line[] = [];
  const unknown: AccountNode[] = [];
  for (const node of candidates) {
    if (isCategory) {
      const values = months.map((month) => categoryMonthAmount(node, entries, today, month));
      lines.push({ node, values, size: values.reduce((total, value) => total + value, 0) });
    } else {
      const balances = months.map((month) => balanceAtMonthEnd(node, month));
      // A balance that is not known has no line: a line with a gap would be wrong.
      if (balances.some((value) => value === null)) {
        unknown.push(node);
        continue;
      }
      const values = balances as number[];
      lines.push({ node, values, size: Math.abs(values[values.length - 1]) });
    }
  }
  return { base, months, withData: lines.filter((line) => line.values.some((value) => value !== 0)), unknown };
}

/** The title and the description of the empty state at the place of the chart (ST-1). */
export interface KontenplanChartEmpty {
  title: string;
  body: string;
}

/** What the page shows at the place of the chart. At most one of the two values is not `null`. */
export interface KontenplanChart {
  /** The configuration of the chart, or `null`: the page shows no chart. */
  chart: KontenplanChartConfig | null;
  /** The empty state (D5), or `null`. */
  empty: KontenplanChartEmpty | null;
}

/**
 * The chart or the empty state of the page, from one pass over the rows.
 * `chart` is `null` for a period of 1 month, and for a selection without a line with data.
 * `empty` is not `null` when no row has a line and one row or more has an unknown month (D5).
 */
export function kontenplanChart(input: KontenplanChartInput): KontenplanChart {
  const rows = chartRows(input);
  if (!rows) return { chart: null, empty: null };
  if (rows.withData.length > 0) return { chart: chartConfig(rows, input), empty: null };
  return { chart: null, empty: rows.unknown.length > 0 ? chartEmpty(rows.unknown) : null };
}

/**
 * The empty state at the place of the chart (D5).
 * The page cannot write a price, and the plugin has no command for it.
 * So the description tells what to do in the chat.
 * A different period can have each price (ST-2, "No data for the period").
 * The page adds the action "Dieses Jahr anzeigen" for a period of the hash.
 */
function chartEmpty(unknown: readonly AccountNode[]): KontenplanChartEmpty {
  return {
    title: 'Kein Diagramm für diesen Zeitraum',
    body: `${withoutLineText(unknown)} Trag den fehlenden Kurs im Chat nach, oder wähl einen anderen Zeitraum.`,
  };
}

/** The configuration of the chart for rows with one line or more. */
function chartConfig({ base, months, withData, unknown }: ChartRows, { period, today }: KontenplanChartInput): KontenplanChartConfig {
  const isCategory = base.isCategory;
  const isSplit = base.children.length > 0;
  const shown = [...withData]
    .sort((a, b) => b.size - a.size || a.node.name.localeCompare(b.node.name, 'de'))
    .slice(0, MAX_LINES);
  const isTop = withData.length > MAX_LINES;
  const range = periodText(period);
  const plural = isCategory ? 'Kategorien' : 'Konten';

  const series: TimeSeries[] = shown.map((line) => ({
    id: line.node.id,
    label: line.node.name,
    type: 'line',
    data: months.map((month, monthIndex) => ({ date: month, value: line.values[monthIndex] })),
  }));

  const measure = isCategory ? 'Betrag in € je Monat' : 'Saldo in € am Monatsende';
  const split = isSplit ? ` nach ${isCategory ? 'Kategorie' : 'Konto'}` : `, ${base.name}`;
  const cut = isTop ? `: die ${formatCount(MAX_LINES)} größten ${plural}` : '';

  const values = shown
    .map((line) =>
      `${line.node.name} ${formatWholeAmount(isCategory ? line.size : line.values[line.values.length - 1])}`,
    )
    .join(', ');
  const top = isTop
    ? ` ${formatCount(withData.length)} ${plural} haben Daten, das Diagramm zeigt die ${formatCount(MAX_LINES)} größten.`
    : '';
  // D6, D-33: the description has the sentence of the rows without a line, as the text line.
  const withoutLine = unknown.length > 0 ? withoutLineText(unknown) : undefined;
  const description =
    (isCategory
      ? `Betrag je Monat, ${range}. Summen im Zeitraum: ${values}.${top}`
      : `Saldo am Monatsende, ${range}. Saldo am Ende des Zeitraums: ${values}.${top}`) + (withoutLine ? ` ${withoutLine}` : '');

  // The running month ends after the last booked day: its point is the balance of that day.
  const runningMonth =
    !isCategory && period.to === today.slice(0, 7) && today < lastDayOfMonth(period.to)
      ? `${formatMonth(period.to)} zeigt den Saldo am ${formatDate(today)}.`
      : undefined;
  // D6, H-35: 2 sentences at maximum: first the rows without a line, then the running month.
  const explanation = [withoutLine, runningMonth].filter((text) => text !== undefined).join(' ') || undefined;

  return { title: `${measure}${split}, ${range}${cut}`, description, unit: 'month', series, explanation };
}

/**
 * The sentence of the rows without a line and the reason (D6): "Ohne Linie: Depot, weil für einen
 * Monat des Zeitraums ein Kurs fehlt." It names 3 rows at maximum, then "und 2 weitere". It names
 * no currency: the tree shows the positions of a row.
 */
export function withoutLineText(rows: readonly AccountNode[]): string {
  const more = rows.length - MAX_NAMES;
  const names =
    rows.slice(0, MAX_NAMES).map((row) => row.name).join(', ') + (more > 0 ? ` und ${formatCount(more)} weitere` : '');
  return `Ohne Linie: ${names}, weil für einen Monat des Zeitraums ein Kurs fehlt.`;
}
