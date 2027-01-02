// Page "Budget > Übersicht" of the app "Haushaltsbuch" (PT-16, spec #132): the categories of the
// running year by group, with the budget, the booked amount and the remaining amount. Put it into
// AppFrame (PT-11) as a child.
// The page reads the book only through the data layer (src/data/): the same data as the
// page "Jahresbericht". `OverviewPage` has the states of the data (ST-4: a skeleton for the first
// load, in the way of ReportPage; E-15: the state of a page without data keeps the page header,
// src/app/PageState.tsx; HS-10: after a change of the book the page shows the new data without a
// skeleton). `OverviewView` shows loaded data.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (the empty prompt of the page template next to the page header for content that
// still needs the page header), components/layout/page-header/ (`pageTitle` as a string,
// `description` of one sentence), components/display/skeleton/ (EuiSkeletonRectangle with
// `isLoading` and `contentAriaLabel`), components/display/empty-prompt/ (a title in a heading, a
// body), components/containers/panel/; see src/budget/GroupedPeriodTable.tsx for the tables.
// Rules: PG-1 (page header with the title and a description of one sentence; no primary action:
// the page does not write, ST-2), Q11 of spec #132 ("Gebucht bis (date)"; the period is the running
// year up to the running month; the period control comes with ticket #203), AP-1 (no metric row),
// V3 (two tables in one panel: income, then the expense groups), TB-2 and PG-13 (the count line
// above the tables on the left, all rows on one page), H-4, H-4b and Q11 of spec #450 (each
// column title with a special term has a tooltip with its definition; the page has no link
// "Begriffe anzeigen"), ST-1 and ST-2 (the empty state of a period without a booking and without
// a budget: the action is only in the chat), E-16 (the error banner of local.json),
// PG-12 (each control works with the keyboard), F-8 and F-13 (each value through format.ts).
// The period (ticket #203): FL-8 and V2 (the period control of PeriodControl.tsx on the right side
// of the page header), PG-3 (the period is in the hash: "#budget/uebersicht?von=2026-01&bis=2026-12";
// a wrong value gives the default period), Q11 (the default period is the running year up to the
// running month; each period ends in the running month at the latest), ST-2 (the empty state of a
// period without data has the action "Dieses Jahr anzeigen": a filled button, the one action of an
// empty state on the EUI page of the empty prompt).
// The search and the filters (ticket #204, spec #451): TB-13 (the shared toolbar of src/list/
// TableToolbar.tsx with the configuration of src/budget/search.ts), V19 (one search controls the
// chart and the tables; its place is D8 of spec #454, see below), TB-2 and FL-9 (one count line
// with "Filter zurücksetzen", directly above the first table; it counts the categories of both
// tables), ST-2 (the empty state "Keine Kategorie
// gefunden" has the action), PG-3 (the search and the collapsed groups are in the hash; typing does
// not add an entry to the browser history). EUI pages (read December 2026, CR-15): components/
// navigation/buttons/button/ (EuiButton in the empty state), utilities/accessibility/
// (EuiScreenReaderLive for the error), and the pages that TableToolbar names.
// The line chart (ticket #205): V7 to V9 and PT-12 (a TimeChart in its own panel above the panel
// of the tabs; src/budget/overviewChart.ts gives its configuration, src/chart/
// TimeChart.tsx draws it), V19 (the search controls the chart and the tables). EUI pages (read
// December 2026, CR-15): dataviz/theming/, dataviz/accessibility-features/, and the pages that
// TimeChart names.
// The tabs (ticket #728 of spec #454): D2 and D3 (below the chart, one panel with the tabs
// "Monate" and "Zeitraum", the toolbar, the count line and the table or the two tables), D4 (the
// tab "Monate" shows one month table: `monthTable()` of src/budget/overview.ts), D8 (the toolbar
// is inside the panel, below the tabs; one search still controls the chart and both tabs), D10
// (the search text stays on a change of the tab: an exception to PG-3), D11 (a search without a
// result: no chart; the tabs and the toolbar stay, and the empty state is in the panel), D12 and
// TB-2 (one count line directly above the header of the table, on both tabs), D13 (the text line
// of the budget months shows only on "Zeitraum"), D18 and PG-3 (the tab is in the hash:
// "tab=zeitraum"; the first tab has no parameter; a tab is a link, so a click adds an entry to the
// browser history, and its link has the current search and groups), PG-20 (a tab is a label, not
// a heading). EUI page (read December 2026 for the prototype of the spec, CR-15; its rules are
// also in "Further Notes" of spec #454; src/report/ReportPage.tsx uses the same components):
// components/containers/tabs/ (EuiTabs of size "m" with EuiTab children; `href` on a tab for
// primary page content; the selected tab follows the address; `href` on only one set of tabs for
// each page; the arrow keys move between the tabs).
// The view of the month table (ticket #729 of spec #454): D3, D6 and D17 (on the tab "Monate", a
// button group with the legend "Werte der Tabelle" selects one of the 3 views of the page; it is
// below the toolbar and above the count line, so that the count line stays directly above the
// table, TB-2), D7 (a period without a budget month has no button group and shows the first view,
// also with another view in the hash), D18 and PG-3 (the view is in the hash: "werte=budget",
// "werte=unterschied"; a change replaces the hash without an entry in the browser history, and
// the page keeps the view as a state, as the search text), D21 and H-35 (the view "Unterschied zum
// Budget" has a text line below the table: `DataNote`), CR-4 and PG-12 (each button is a stop of
// the Tab key, and the selected view has `aria-pressed`). EUI page (read January 2027, CR-15):
// components/navigation/buttons/group/ (children API, as src/report/YearGridTab.tsx:
// `variant="selection"`, `type="single"`, `legend`, one EuiButton child with an id that is unique
// on the page, `idSelected`, `onChange(id)`; no deprecated `options`, `color` or `name`).
// The states (ticket #206): V5 and V20 (a period without budget months shows only the booked
// amounts: no status, no toggles and a search with only the fields that show), F-11 (the text line under the tables names the budget months when only some months have
// budget entries). EUI pages (read December 2026, CR-15):
// components/display/callout/ (EuiCallOut with `title`, `iconType` and the default color primary
// for information; the short text in `text`: the callouts of the plan) and components/display/text/
// (EuiText `size="xs"` and `color="subdued"` for the text line: `DataNote` of src/help/, H-35).
// The age of the last booking (spec #457): D4 and F-8 (the sentence of the page header has the
// long date: "Gebucht bis 7. Dezember 2026."), Q16, D3 and H-7 (when today is later than the last
// booked day, the information icon `InfoPopover` of src/help/ shows directly after the sentence;
// no callout of old data), D9 (the sentence and the icon are one row in the children of the page
// header: `description` is one <p>, and a popover in a <p> is invalid HTML), D7 and PG-12 (when
// new data remove the icon while it has the focus, the focus goes to the page title, which has
// `tabIndex={-1}`), ST-2 (no button: the import is in the chat). EUI pages (read December 2026 for
// the prototype of the spec, CR-15): components/layout/page-header/ ("any combination of
// pageTitle, description, tabs, or any children"; `pageTitle` as a node, `children`),
// components/layout/flex/ (EuiFlexGroup for one row: `gutterSize`, `alignItems`,
// `responsive={false}`), components/display/text/ (EuiText with `grow={false}` and a <p>), and
// the pages that `InfoPopover` names.
// The forecast (ticket #207): V10 and V11 (one view in two modes: `OverviewView` and
// `ForecastView` share `BudgetLayout`, the hooks of the hash and of the search, the period control,
// the chart and the tables), Q1a, ST-1 to ST-3 and CR-10 (without an active plan, "Forecast" shows
// only the empty state with the filled action "Plan erstellen"; no page header), V26, V-7 and A-4
// (the block "Grundlage: dein aktiver Plan" directly below the page header: a panel with a title,
// a description list and a link), V21 (the ranges of src/budget/forecast.ts; the month fields stop
// at the end of the plan), V20 and V23 (the callouts "Kein Plan aktiv" and "Dein Plan gilt ab
// (Monat)" of "Übersicht" when its period has no budget). The page reads the active plan as the
// page "Aktiver Plan" does (src/plan/PlanPages.tsx: `ACTIVE_PLAN_KEY`, `loadActivePlan`): one
// load for both. EUI pages (read December 2026, CR-15): components/display/description-list/
// (EuiDescriptionList with `listItems`, `type="column"`, `compressed`),
// components/containers/panel/ (EuiPanel `color="subdued"`), components/display/title/ (EuiTitle
// with a heading), components/navigation/link/ (EuiLink with `href`),
// components/display/empty-prompt/ and components/templates/page-template/
// (EuiPageTemplate.EmptyPrompt for a fully empty page).
// The source of the budget (spec #453: D5 to D7, D10, D15): `BudgetSource` of BudgetSource.tsx
// directly below the page header of "Übersicht" when its period has a budget month, and the callout
// "Dein Plan galt bis (Monat)" for a period after the last month of the plan.
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  EuiButton,
  EuiButtonGroup,
  EuiCallOut,
  EuiContext,
  EuiDescriptionList,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPageTemplate,
  EuiPanel,
  EuiScreenReaderLive,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiTab,
  EuiTabs,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { TimeChart, type TimeChartProps } from '../chart/TimeChart';
import { useBookData, useWorkingData } from '../data/BookData';
import type { ActivePlan } from '../data/DataSource';
import { DataNote } from '../help/DataNote';
import { InfoPopover } from '../help/InfoPopover';
import { RESET_FILTERS_LABEL, TableCount, TableToolbar, useTableSearch, type TableSearch } from '../list/TableToolbar';
import { ACTIVE_PLAN_HASH, ACTIVE_PLAN_KEY, CREATE_PLAN, loadActivePlan, NEW_PLAN_HASH } from '../plan/PlanPages';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { SKELETON_MAPPING } from '../report/ReportPage';
import type { ReportData } from '../report/types';
import { BudgetSource } from './BudgetSource';
import {
  defaultForecastPeriod,
  forecastBudgetMonths,
  forecastLast,
  forecastRanges,
  forecastRows,
  forecastStart,
  planEnd,
  planOfBudget,
  planPeriod,
} from './forecast';
import { GroupedPeriodTable, type GroupedPeriodTableConfig } from './GroupedPeriodTable';
import {
  budgetMonths,
  daysSinceLastBooking,
  isoDay,
  lastBookedDay,
  monthsOf,
  periodRows,
  runningYearPeriod,
  type IsoMonth,
  type Period,
  type PeriodRow,
} from './model';
import { actualRanges, parsePeriod, samePeriod, type PeriodRange } from './period';
import { PeriodControl } from './PeriodControl';
import { forecastChartConfig, overviewChartConfig } from './overviewChart';
import {
  budgetMonthsText,
  bookedUntilText,
  FORECAST_HASH,
  FORECAST_TABS_LABEL,
  FORECAST_TITLE,
  forecastMonthViews,
  forecastTables,
  monthTable,
  OVERVIEW_TABS_LABEL,
  overviewMonthViews,
  MONTH_VIEW_LEGEND,
  LAST_BOOKING_IMPORT_TEXT,
  LAST_BOOKING_LABEL,
  LAST_BOOKING_TITLE,
  lastBookingAgeText,
  NO_PLAN_FORECAST_TEXT,
  NO_PLAN_OVERVIEW_TEXT,
  NO_PLAN_TITLE,
  OVERVIEW_HASH,
  OVERVIEW_TITLE,
  overviewTables,
  PLAN_BASIS_TITLE,
  planBasisFacts,
  planEndedTitle,
  planLaterTitle,
  periodText,
  periodWithoutBudgetText,
  VIEW_ACTIVE_PLAN,
  type MonthTableView,
  type MonthTableViews,
  type OverviewTables,
} from './overview';
import {
  BUDGET_TABS,
  categoryItems,
  categorySearch,
  forecastItems,
  forecastSearch,
  matchingRows,
  NO_CATEGORY,
  parseTab,
  parseViewState,
  periodViewQuery,
  MONTH_VIEWS,
  tabQuery,
  viewQuery,
  type BudgetTab,
  type MonthView,
  type ViewState,
} from './search';

/** The props of both pages. Each page needs a `BookDataProvider`. */
export interface BudgetPageProps {
  /** The query of the hash: "?von=2026-01&bis=2026-12&q=…&zu=…&tab=zeitraum&werte=budget" (PG-3). */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
  /**
   * Called with the new hash after each change of the search, of a collapsed group or of the view
   * of the month table. Default:
   * it replaces the hash without an entry in the browser history and without a "hashchange".
   */
  onReplace?: (hash: string) => void;
  /** The date of today as "2026-12-14" (Q16). Default: the date of the browser. */
  today?: string;
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

function replaceLocationHash(hash: string): void {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
}

/** The page header and a skeleton for the first load (ST-4). */
function LoadingPage({ title }: { title: string }) {
  return (
    <>
      <EuiPageTemplate.Header pageTitle={title} />
      <EuiPageTemplate.Section>
        {/* "Übersicht wird geladen": the singular form of the skeleton label (ST-4). */}
        <EuiContext i18n={{ mapping: SKELETON_MAPPING }}>
          <EuiSkeletonRectangle isLoading contentAriaLabel={title} width="100%" height={320} borderRadius="m" />
        </EuiContext>
      </EuiPageTemplate.Section>
    </>
  );
}

/**
 * The page "Übersicht" with the books of the data layer. The page uses the data of the page
 * "Jahresbericht" (`REPORT_KEY`), so the two pages load the book once. It reads the active plan
 * for its callouts (V20, V23); until the plan loads, or when it cannot load, the page shows no
 * callout of the plan.
 */
export function OverviewPage({ subPath, onNavigate, onReplace, today }: BudgetPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);

  if (report.status === 'loading') return <LoadingPage title={OVERVIEW_TITLE} />;
  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={OVERVIEW_TITLE} />
        <PageState state={report} />
      </>
    );
  }
  return (
    <OverviewView
      data={report.data}
      plan={plan.status === 'ready' ? plan.data : undefined}
      subPath={subPath}
      onNavigate={onNavigate}
      onReplace={onReplace}
      today={today}
    />
  );
}

/** The empty state of "Forecast" without an active plan (Q1a, V23). No page header (ST-3). */
function NoPlanForecast() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>{NO_PLAN_TITLE}</h2>}
      body={<p>{NO_PLAN_FORECAST_TEXT}</p>}
      actions={
        <EuiButton fill href={NEW_PLAN_HASH}>
          {CREATE_PLAN}
        </EuiButton>
      }
    />
  );
}

/** The page "Forecast" with the books and the active plan of the data layer. */
export function ForecastPage({ subPath, onNavigate, onReplace, today }: BudgetPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);

  const failed = hasNoData(report) ? report : hasNoData(plan) ? plan : null;
  if (failed) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={FORECAST_TITLE} />
        <PageState state={failed} />
      </>
    );
  }
  if (report.status !== 'ready' || plan.status !== 'ready') return <LoadingPage title={FORECAST_TITLE} />;
  if (!plan.data) return <NoPlanForecast />;
  return (
    <ForecastView
      data={report.data}
      plan={plan.data}
      subPath={subPath}
      onNavigate={onNavigate}
      onReplace={onReplace}
      today={today}
    />
  );
}

export interface OverviewViewProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
  /**
   * The active plan (V20, V23): `null` without a plan; `undefined` when the page does not know it
   * yet. It sets the callouts of a period without budget and the block of the source of the budget.
   */
  plan?: ActivePlan | null;
  /**
   * The query of the hash: the period "?von=2026-01&bis=2026-12" (without it: the running year),
   * the search "q", the collapsed groups "zu", the tab "tab=zeitraum" (without it: "Monate") and
   * the view of the month table "werte=budget" or "werte=unterschied" (without it: the first view).
   */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
  /** Called with the new hash after a change of the search, of a group or of the view. Default: `history.replaceState`. */
  onReplace?: (hash: string) => void;
  /** The date of today as "2026-12-14" (Q16). Default: the date of the browser. */
  today?: string;
}

export interface ForecastViewProps extends Omit<OverviewViewProps, 'plan'> {
  /** The active plan: the source of the forecast. */
  plan: ActivePlan;
}

/** The search text, the collapsed groups, the view of the month table and the tab of the hash, and the changes of them (PG-3). */
function useViewState(
  base: string,
  subPath: string | undefined,
  onNavigate: (hash: string) => void,
  onReplace: (hash: string) => void,
) {
  // The page keeps them as a state and writes them into the hash without a "hashchange". A new
  // hash from outside (a link, the back button, a new period) sets them again: the state follows
  // `subPath`.
  const [view, setView] = useState<ViewState & { subPath?: string }>(() => ({ subPath, ...parseViewState(subPath) }));
  if (view.subPath !== subPath) setView({ subPath, ...parseViewState(subPath) });
  const { query, collapsed, monthView } = view;
  const changeView = (next: ViewState) => {
    setView({ subPath, ...next });
    onReplace(`${base}${viewQuery(next, subPath)}`);
  };
  return {
    query,
    collapsed,
    // Spec #454, D18: the tab is only in the hash. A click on a tab is a link with an entry in the
    // browser history, so the page gets the new `subPath` from the app.
    tab: parseTab(subPath),
    // D18: the view of the month table. A change replaces the hash, as the search does.
    monthView,
    changeMonthView: (next: MonthView) => changeView({ query, collapsed, monthView: next }),
    // The link of a tab has the current search text, groups and view, also after a change that
    // only replaced the hash: the page has no new `subPath` then (D10, D18).
    tabHref: (tab: BudgetTab) => `${base}${tabQuery(tab, viewQuery(view, subPath))}`,
    changeQuery: (next: string) => changeView({ query: next, collapsed, monthView }),
    // The two tables share the collapsed groups. A group is expanded at the start.
    toggleGroup: (id: string) => {
      const next = new Set(collapsed);
      if (!next.delete(id)) next.add(id);
      changeView({ query, collapsed: next, monthView });
    },
    // A new period keeps the search, the collapsed groups, the view and the tab.
    selectPeriod: (next: Period) => onNavigate(`${base}${periodViewQuery(next, view, subPath)}`),
  };
}

interface BudgetLayoutProps<I> {
  data: ReportData;
  title: string;
  bookedUntil: string | null;
  /** The period control, or `null` without a book. */
  periodControl: { period: Period; ranges: PeriodRange[]; first: string; last: string } | null;
  /** The parts directly below the page header: the block of the plan (V26). */
  basis?: ReactNode;
  /** The callouts below `basis`: the callouts of the plan (V20). */
  callouts?: ReactNode;
  /** The days from the last booked day to today (Q16). Above 0, the page header has the information icon. */
  lastBookingDays: number;
  period: Period | null;
  /** The period of the action "Dieses Jahr anzeigen" of the empty state. */
  home: Period | null;
  /** The number of rows of the period without the search. */
  allRowCount: number;
  view: ReturnType<typeof useViewState>;
  search: TableSearch<I>;
  chart: Omit<TimeChartProps, 'height'> | null;
  /** The accessible name of the tabs: "Tabellen der Übersicht" (spec #454, D2). */
  tabsLabel: string;
  /** The table of the tab "Monate" (spec #454, D4) with the view `shownMonthView`. `null` without a row. */
  monthTable: GroupedPeriodTableConfig | null;
  /**
   * The views of the button group "Werte der Tabelle" (spec #454, D6, D17). `null` for a period
   * without a budget month: no button group (D7).
   */
  monthViews: Record<MonthView, Pick<MonthTableView, 'label' | 'note'>> | null;
  /** The view that the month table shows: the view of the hash, or the first view without a budget month. */
  shownMonthView: MonthView;
  /** The two tables of the tab "Zeitraum". */
  tables: OverviewTables | null;
  /** The text line of the budget months. It shows only on the tab "Zeitraum" (spec #454, D13). */
  budgetNote: string | null;
}

/** The start of the id of each button of the group "Werte der Tabelle": unique on the page. */
const MONTH_VIEW_ID = 'budgetMonthView-';

/** The parts of both pages (V10, V11). The page computes the content; this component shows it. */
function BudgetLayout<I>({
  data,
  title,
  bookedUntil,
  periodControl,
  basis,
  callouts,
  lastBookingDays,
  period,
  home,
  allRowCount,
  view,
  search,
  chart,
  tabsLabel,
  monthTable,
  monthViews,
  shownMonthView,
  tables,
  budgetNote,
}: BudgetLayoutProps<I>) {
  const { collapsed, toggleGroup, selectPeriod, tab, tabHref, changeMonthView } = view;
  const monthViewNote = monthViews?.[shownMonthView].note;
  const hasResult = search.matches.length > 0;
  const titleRef = useRef<HTMLSpanElement>(null);
  const isHome = !period || !home || samePeriod(period, home);

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={
          // D7 of spec #457: the title takes the focus from code, and it is no stop of the Tab
          // key. EuiTitle has no prop for `tabIndex`, so the element is inside the <h1>.
          <span ref={titleRef} tabIndex={-1}>
            {title}
          </span>
        }
        rightSideItems={
          periodControl
            ? [
                <PeriodControl
                  key="period"
                  period={periodControl.period}
                  ranges={periodControl.ranges}
                  first={periodControl.first}
                  last={periodControl.last}
                  onChange={selectPeriod}
                />,
              ]
            : undefined
        }
      >
        {bookedUntil && (
          // D9 of spec #457: the header puts `description` into one <p>, and a popover in a <p> is
          // invalid HTML. So the sentence and the icon are one row in the children of the header,
          // with the look of a description: EuiText with `grow={false}`.
          <EuiFlexGroup gutterSize="xs" alignItems="center" responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiText grow={false}>
                <p>{bookedUntilText(bookedUntil)}</p>
              </EuiText>
            </EuiFlexItem>
            {lastBookingDays > 0 && (
              // Q16, H-7, ST-2: the age of the last booking. The import is in the chat: no button.
              <EuiFlexItem grow={false}>
                <InfoPopover
                  label={LAST_BOOKING_LABEL}
                  title={LAST_BOOKING_TITLE}
                  data-test-subj="overviewLastBooking"
                  focusOnRemove={() => titleRef.current}
                >
                  <p>{lastBookingAgeText(lastBookingDays)}</p>
                  <p>{LAST_BOOKING_IMPORT_TEXT}</p>
                </InfoPopover>
              </EuiFlexItem>
            )}
          </EuiFlexGroup>
        )}
      </EuiPageTemplate.Header>
      {basis && (
        <EuiPageTemplate.Section paddingSize="l">
          {basis}
        </EuiPageTemplate.Section>
      )}
      {callouts && (
        <EuiPageTemplate.Section paddingSize="l">
          {callouts}
        </EuiPageTemplate.Section>
      )}
      {!period || !tables || allRowCount === 0 ? (
        // ST-1, ST-2: a different period can have data, so the action selects the running year.
        // In the running year, only the chat can add a booking or a budget: no button.
        <EuiPageTemplate.EmptyPrompt
          title={<h2>Keine Buchungen in diesem Zeitraum</h2>}
          body={
            <p>
              {period
                ? `Das Haushaltsbuch hat für ${periodText(period)} keine Buchung und kein Budget.`
                : 'Das Haushaltsbuch hat keine Buchung und kein Budget.'}
              {isHome ? ' Importiere im Chat einen Kontoauszug.' : ''}
            </p>
          }
          actions={
            !isHome && home ? (
              <EuiButton fill onClick={() => selectPeriod(home)}>
                Dieses Jahr anzeigen
              </EuiButton>
            ) : undefined
          }
        />
      ) : (
        <EuiPageTemplate.Section>
          {data.loadError && <LoadErrorBanner error={data.loadError} shownBy={`die Seite „${title}“`} />}
          {/* V7 to V9: the chart in its own panel, above the panel of the tabs. Spec #454, D11: no
              chart when the search leaves no category. */}
          {hasResult && chart && (
            <>
              <TimeChart {...chart} height={260} />
              <EuiSpacer size="m" />
            </>
          )}
          {/* Spec #454, D3: one panel with the tabs, the toolbar, the count line and the table. */}
          <EuiPanel hasBorder>
            {/* D2, D18: each tab is a link, so that a click adds an entry to the browser history. */}
            <EuiTabs size="m" bottomBorder={false} aria-label={tabsLabel}>
              {BUDGET_TABS.map((item) => (
                <EuiTab key={item.id} href={tabHref(item.id)} isSelected={item.id === tab}>
                  {item.label}
                </EuiTab>
              ))}
            </EuiTabs>
            <EuiSpacer size="m" />
            {/* D8: one search controls the chart and both tabs. It is below the tabs. */}
            <TableToolbar search={search} />
            <EuiSpacer size="m" />
            {!hasResult ? (
              // ST-2: the search and the filters remove each category. The action removes them.
              // PG-17: an empty state in the content of the page is 16 px, h2 under the h1.
              <EuiEmptyPrompt
                titleSize="xs"
                title={<h2>{NO_CATEGORY.title}</h2>}
                body={<p>{NO_CATEGORY.body}</p>}
                actions={<EuiButton onClick={search.resetFilters}>{RESET_FILTERS_LABEL}</EuiButton>}
              />
            ) : (
              <>
                {tab === 'monate' && monthViews && (
                  // D3, D6: the view of the month table, above the count line. Each button has an
                  // id that is unique on the page.
                  <>
                    <EuiButtonGroup
                      legend={MONTH_VIEW_LEGEND}
                      variant="selection"
                      type="single"
                      idSelected={`${MONTH_VIEW_ID}${shownMonthView}`}
                      onChange={(id) => {
                        const next = MONTH_VIEWS.find((item) => `${MONTH_VIEW_ID}${item}` === id);
                        if (next) changeMonthView(next);
                      }}
                    >
                      {MONTH_VIEWS.map((id) => (
                        <EuiButton key={id} id={`${MONTH_VIEW_ID}${id}`}>
                          {monthViews[id].label}
                        </EuiButton>
                      ))}
                    </EuiButtonGroup>
                    <EuiSpacer size="m" />
                  </>
                )}
                {/* TB-2, D12: one count line, directly above the header of the first table. */}
                <TableCount search={search} data-test-subj="overviewCount" />
                <EuiSpacer size="s" />
                {tab === 'monate' ? (
                  <>
                    {monthTable && <GroupedPeriodTable config={monthTable} collapsed={collapsed} onToggleGroup={toggleGroup} />}
                    {/* D21, H-35: the direction of the difference. */}
                    {monthTable && monthViewNote && <DataNote data-test-subj="overviewValuesNote">{monthViewNote}</DataNote>}
                  </>
                ) : (
                  <>
                    {tables.income && (
                      <GroupedPeriodTable config={tables.income} collapsed={collapsed} onToggleGroup={toggleGroup} />
                    )}
                    {tables.income && tables.expenses && <EuiSpacer size="l" />}
                    {tables.expenses && (
                      <GroupedPeriodTable config={tables.expenses} collapsed={collapsed} onToggleGroup={toggleGroup} />
                    )}
                    {budgetNote && (
                      // F-11, V20: the budget and the status use fewer months than the period (H-35).
                      <DataNote data-test-subj="overviewBudgetMonths">{budgetNote}</DataNote>
                    )}
                  </>
                )}
              </>
            )}
          </EuiPanel>
        </EuiPageTemplate.Section>
      )}
      {/* Announces the error of the search, which shows after a pause. Present from the first
          render (utilities/accessibility/). */}
      <EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>
    </>
  );
}

/**
 * The month table of a page for the view of the hash (spec #454, D4, D6, D7, D17): the props of
 * `BudgetLayout` for the tab "Monate". `viewsOf` gives the 3 views of the page for its budget
 * months. A period without a budget month shows the first view and has no button group.
 */
function useMonthTable<R extends PeriodRow>(
  viewsOf: (budgetMonths: IsoMonth[]) => MonthTableViews<R>,
  withBudgetMonths: IsoMonth[],
  selected: MonthView,
  rows: R[],
  period: Period | null,
): Pick<BudgetLayoutProps<unknown>, 'monthTable' | 'monthViews' | 'shownMonthView'> {
  const views = useMemo(() => viewsOf(withBudgetMonths), [viewsOf, withBudgetMonths]);
  const withBudget = withBudgetMonths.length > 0;
  const shown = withBudget ? selected : 'standard';
  const table = useMemo(() => (period ? monthTable(rows, period, views[shown]) : null), [rows, period, views, shown]);
  return { monthTable: table, monthViews: withBudget ? views : null, shownMonthView: shown };
}

/** The first month of the month fields: Jänner of the oldest book. */
function firstMonthOf(data: ReportData): string | null {
  return data.books.length === 0 ? null : `${Math.min(...data.books.map((book) => book.year))}-01`;
}

/** The page "Übersicht" for loaded data. `OverviewPage` shows it. */
export function OverviewView({
  data,
  plan,
  subPath,
  onNavigate = setLocationHash,
  onReplace = replaceLocationHash,
  today,
}: OverviewViewProps) {
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  // Q11: the running month is the month of the last booked day. The fields start in Jänner of the
  // oldest book.
  const running = thisYear?.to ?? null;
  const first = useMemo(() => firstMonthOf(data), [data]);
  const period = useMemo(
    () => (thisYear && running ? parsePeriod(subPath, thisYear, running) : null),
    [subPath, thisYear, running],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const view = useViewState(OVERVIEW_HASH, subPath, onNavigate, onReplace);

  const allRows = useMemo(() => (period ? periodRows(data.books, period) : []), [data, period]);
  const items = useMemo(() => categoryItems(allRows), [allRows]);
  // V5, V20: the months with budget entries. Without one, the page shows only the booked amounts.
  const withBudgetMonths = useMemo(() => (period ? budgetMonths(data.books, period) : []), [data, period]);
  const withBudget = withBudgetMonths.length > 0;
  const schema = categorySearch(withBudget);
  const search = useTableSearch({ schema, items, query: view.query, onQueryChange: view.changeQuery });
  const rows = useMemo(() => matchingRows(allRows, search.matches), [allRows, search.matches]);
  const tables = useMemo(() => (period ? overviewTables(rows, period, withBudget) : null), [rows, period, withBudget]);
  // Spec #454, D4, D6 and D7: the table of the tab "Monate" with the selected view. A period
  // without a budget month shows the first view, the booked amount of each month.
  const months = useMonthTable(overviewMonthViews, withBudgetMonths, view.monthView, rows, period);
  // V7 to V9: with a search or a filter, the chart shows categories, else groups. It follows the
  // last valid search, as the tables do (H-33).
  const hasClauses = (search.validQuery?.ast.clauses.length ?? 0) > 0;
  const chart = useMemo(
    () => (period ? overviewChartConfig(rows, period, hasClauses, bookedUntil) : null),
    [rows, period, hasClauses, bookedUntil],
  );

  // V20, V23: a period without budget tells why. The plan is unknown until it loads: no callout.
  let callouts: ReactNode = null;
  if (period && !withBudget && plan === null) {
    callouts = (
      <EuiCallOut title={NO_PLAN_TITLE} iconType="flag" data-test-subj="overviewNoPlan">
        <p>
          {NO_PLAN_OVERVIEW_TEXT} <EuiLink href={NEW_PLAN_HASH}>{CREATE_PLAN}</EuiLink>
        </p>
      </EuiCallOut>
    );
  } else if (period && !withBudget && plan && plan.first_month > period.to) {
    callouts = (
      <EuiCallOut title={planLaterTitle(plan)} iconType="flag" text={periodWithoutBudgetText(period)} data-test-subj="overviewPlanLater" />
    );
  } else if (period && !withBudget && plan && planEnd(plan) < period.from) {
    // Spec #453, D15: the period starts after the last month of the plan.
    callouts = (
      <EuiCallOut title={planEndedTitle(plan)} iconType="flag" text={periodWithoutBudgetText(period)} data-test-subj="overviewPlanEnded" />
    );
  }

  return (
    <BudgetLayout
      data={data}
      title={OVERVIEW_TITLE}
      bookedUntil={bookedUntil}
      periodControl={period && first && running ? { period, ranges, first, last: running } : null}
      // Spec #453, D5 to D7: the source of the budget. The plan is unknown until it loads: no block.
      basis={withBudget && plan !== undefined ? <BudgetSource plan={planOfBudget(plan, withBudgetMonths)} /> : undefined}
      callouts={callouts}
      lastBookingDays={daysSinceLastBooking(bookedUntil, today ?? isoDay(new Date()))}
      period={period}
      home={thisYear}
      allRowCount={allRows.length}
      view={view}
      search={search}
      chart={chart}
      tabsLabel={OVERVIEW_TABS_LABEL}
      {...months}
      tables={tables}
      budgetNote={period ? budgetMonthsText(withBudgetMonths, monthsOf(period).length) : null}
    />
  );
}

/** The block "Grundlage: dein aktiver Plan" directly below the page header (V26). */
function PlanBasis({ plan, start, bookedUntil }: { plan: ActivePlan; start: string | null; bookedUntil: string | null }) {
  return (
    <EuiPanel color="subdued" paddingSize="m" data-test-subj="forecastPlanBasis">
      <EuiFlexGroup gutterSize="m" alignItems="baseline" justifyContent="spaceBetween" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          {/* PG-16, D-6a: a panel title is xs. */}
          <EuiTitle size="xs">
            <h2>{PLAN_BASIS_TITLE}</h2>
          </EuiTitle>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiLink href={ACTIVE_PLAN_HASH}>{VIEW_ACTIVE_PLAN}</EuiLink>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size="s" />
      <EuiDescriptionList
        type="column"
        compressed
        columnWidths={[1, 4]}
        listItems={planBasisFacts(plan, start, bookedUntil)}
      />
    </EuiPanel>
  );
}

/** The page "Forecast" for loaded data and an active plan. `ForecastPage` shows it. */
export function ForecastView({
  data,
  plan,
  subPath,
  onNavigate = setLocationHash,
  onReplace = replaceLocationHash,
  today,
}: ForecastViewProps) {
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  const running = thisYear?.to ?? null;
  const first = useMemo(() => firstMonthOf(data), [data]);
  // V21: the ranges and the month fields end at the last month of the plan.
  const last = running ? forecastLast(plan, running) : null;
  const ranges = useMemo(() => (running ? forecastRanges(plan, running) : []), [plan, running]);
  const period = useMemo(
    () => (running && last ? parsePeriod(subPath, defaultForecastPeriod(plan, running), last) : null),
    [subPath, plan, running, last],
  );
  const start = running ? forecastStart(plan, running) : null;
  const view = useViewState(FORECAST_HASH, subPath, onNavigate, onReplace);

  const allRows = useMemo(
    () => (period && running ? forecastRows(data.books, plan, period, running) : []),
    [data, plan, period, running],
  );
  const items = useMemo(() => forecastItems(allRows), [allRows]);
  const withBudgetMonths = useMemo(() => (period ? forecastBudgetMonths(data.books, plan, period) : []), [data, plan, period]);
  const withBudget = withBudgetMonths.length > 0;
  const schema = forecastSearch(withBudget);
  const search = useTableSearch({ schema, items, query: view.query, onQueryChange: view.changeQuery });
  const rows = useMemo(() => matchingRows(allRows, search.matches), [allRows, search.matches]);
  const tables = useMemo(() => (period ? forecastTables(rows, period, withBudget) : null), [rows, period, withBudget]);
  // Spec #454, D17 and D7: the table of the tab "Monate" with the selected view. A period without
  // a budget month shows the first view, the forecast of each month.
  const months = useMonthTable(forecastMonthViews, withBudgetMonths, view.monthView, rows, period);
  const hasClauses = (search.validQuery?.ast.clauses.length ?? 0) > 0;
  const chart = useMemo(
    () => (period ? forecastChartConfig(rows, period, hasClauses, bookedUntil, start, planPeriod(plan)) : null),
    [rows, period, hasClauses, bookedUntil, start, plan],
  );

  return (
    <BudgetLayout
      data={data}
      title={FORECAST_TITLE}
      bookedUntil={bookedUntil}
      periodControl={period && first && last ? { period, ranges, first, last } : null}
      basis={<PlanBasis plan={plan} start={start} bookedUntil={bookedUntil} />}
      lastBookingDays={daysSinceLastBooking(bookedUntil, today ?? isoDay(new Date()))}
      period={period}
      // The default period: the empty state of another period selects it.
      home={running ? defaultForecastPeriod(plan, running) : null}
      allRowCount={allRows.length}
      view={view}
      search={search}
      chart={chart}
      tabsLabel={FORECAST_TABS_LABEL}
      {...months}
      tables={tables}
      budgetNote={period ? budgetMonthsText(withBudgetMonths, monthsOf(period).length) : null}
    />
  );
}
