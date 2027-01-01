// The results below the chat of a draft with a proposal (spec #134, R6 and Q22, PT-14):
// the panel "Vorschlag" with the facts, the line chart of the debts (PT-12) and 3 tabs with the
// numbers of today next to the proposal. src/plan/proposal.ts has the model.
// EUI pages (read December 2026, CR-15, IM-1): components/containers/tabs/ (EuiTabs with EuiTab
// children; the medium size; `href` for primary page content, so the selected tab follows the URL
// hash and the browser history), components/display/description-list/ (`listItems`,
// `type="column"`, `compressed`, `columnWidths`), components/display/callout/ (a title always;
// `title` and `text`; `color="warning"` and `color="danger"` with `iconType="warning"`),
// components/tables/basic/ (`tableCaption`, `footer` of a column, `responsiveBreakpoint`),
// components/tables/custom/ (EuiTable from EuiTableHeader, EuiTableBody, EuiTableFooter;
// `mobileOptions.header` on each EuiTableRowCell; `setScopeRow`), components/tables/layout-guidelines/
// (`scrollableInline` with `tableLayout="auto"`, `responsiveBreakpoint={false}`, numbers right,
// no wrap of an amount, the tooltip of a column title through its tooltip prop with
// `icon: 'question'`, not an EuiToolTip in the name), components/display/tooltip/ (EuiToolTip
// around an element that the keyboard reaches: the short name of an account with `tabIndex={0}`;
// a screen reader reads the content as the description of the element), components/navigation/buttons/group/ (children API
// of EUI 124.0.0: `variant="selection"`, `type="single"`, `legend`, one EuiButton child with an id
// that is unique on the page for each year, `idSelected`, `onChange(id)`; no deprecated `options`,
// `color` or `name`), components/display/skeleton/, components/display/empty-prompt/ (`title`,
// `body`, `actions`, `titleSize="xs"`), utilities/accessibility/ (EuiScreenReaderLive: present
// from the first render), components/layout/panel/, components/display/title/,
// components/display/text/; see src/list/TableToolbar.tsx for the search toolbar,
// src/chart/TimeChart.tsx for the chart and src/grid/MonthGrid.tsx for the grid.
// Rules: AP-1 and BU-5 (no row of metric tiles: 4 facts in a description list), B-3 (the chart
// before the tables), CR-4 (a change has a sign, not only a color), CR-7, D-7, D-12, D-17, D-31,
// D-33 and D-37 (through TimeChart), CR-9, TB-2, TB-13 and PG-13 (a search toolbar and a count
// line for each table, one of both for "Einnahmen" and "Ausgaben"; all rows of the grid), ST-2
// (the empty state of a search), PG-3 and BU-6 (3 tabs of the medium size; the tab, the year of
// the grid and the search texts in the URL hash), PG-4 to PG-8 (amounts right, not cut, digits of
// equal width, a footer "Summe" where the sum has a meaning: not for the balances of asset
// accounts next to debts), F-3 (2 tables, "Einnahmen" and "Ausgaben"; "Einnahmen minus Ausgaben"
// with a sign), F-4, F-5 (whole euros on each component of the page), F-11 (the period of each
// column in the subtitle), F-13 (each value through src/format.ts), H-4, H-4b, H-5, H-6 and H-27
// (a question-mark icon with the definition of src/help/terms.ts at each column title with a
// special term), F-12, PG-12 and H-4a (the full account in a tooltip that the keyboard reaches, no
// HTML `title` attribute), ST-4 (a skeleton while the numbers of today load), E-2 and E-16 (the
// numbers of today do not load: an error banner in the tab, and the chart and the facts stay),
// HS-10 (the numbers load again after a change of the book), AP-15 (only tokens of the theme),
// IM-2 (EUI utility classes eui-textNumber and eui-textNoWrap,
// getting-started/theming/utilities/typography/), V-11 and the glossary.
import { useId, useMemo, type ReactNode } from 'react';
import {
  EuiBasicTable,
  EuiButton,
  EuiButtonGroup,
  EuiCallOut,
  EuiDescriptionList,
  EuiEmptyPrompt,
  EuiPanel,
  EuiScreenReaderLive,
  EuiScreenReaderOnly,
  EuiSkeletonText,
  EuiSpacer,
  EuiTab,
  EuiTable,
  EuiTableBody,
  EuiTableFooter,
  EuiTableFooterCell,
  EuiTableHeader,
  EuiTableHeaderCell,
  EuiTableRow,
  EuiTableRowCell,
  EuiTabs,
  EuiText,
  EuiTitle,
  EuiToolTip,
  useEuiTheme,
} from '@elastic/eui';
import { CommandTextView, ERROR_STATES, hasNoData } from '../app/PageState';
import { TimeChart } from '../chart/TimeChart';
import { useBookData, type BookData } from '../data/BookData';
import type { DataSource, PlanProposal } from '../data/DataSource';
import { formatLongDate, formatSignedAmount, formatWholeAmount } from '../format';
import { MonthGrid } from '../grid/MonthGrid';
import { DataNote } from '../help/DataNote';
import { TERMS, tooltipText, type Term } from '../help/terms';
import { helpTooltip } from '../list/columns';
import { SEARCH_PARAM, withHashParam, withHashQuery } from '../list/hashQuery';
import { RESET_FILTERS_LABEL, TableCount, TableToolbar, useTableSearch, type TableSearch } from '../list/TableToolbar';
import { useHashParam } from '../list/useHashParam';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import {
  accountRows,
  debtChart,
  debtRows,
  matchingOverview,
  overview,
  planGrid,
  planYears,
  proposalFacts,
  savingAccounts,
  type AccountRow,
  type Fact,
  type DebtPlanRow,
  type OverviewRow,
  type OverviewSums,
} from './proposal';
import {
  ACCOUNT_SEARCH,
  CATEGORY_SEARCH,
  CATEGORY_SEARCH_LABEL,
  categoryItems,
  DEBT_SEARCH_PARAM,
  debtSearchOf,
  NO_CATEGORY,
  type PlanSearch,
} from './search';

/** The tabs below the chart, in their order (Q22). The first one is the default. */
export const PROPOSAL_TABS = [
  { id: 'uebersicht', label: 'Übersicht' },
  { id: 'monate', label: 'Kategorien und Monate' },
  { id: 'konten', label: 'Konten und Schulden' },
] as const;
export type ProposalTabId = (typeof PROPOSAL_TABS)[number]['id'];

/**
 * The word for the amounts of the view: "Vorschlag" on the page of a draft, "Plan" on the page
 * "Aktiver Plan" (V-11, glossary: an approved draft is the plan).
 */
export type PlanNoun = 'Vorschlag' | 'Plan';

/** The definition of "Änderung" for each noun: one entry for each meaning (spec #450, Q12c). */
const CHANGE_TERM: Record<PlanNoun, Term> = { Vorschlag: TERMS.changeOfProposal, Plan: TERMS.changeOfPlan };
const COLUMNS = {
  category: 'Kategorie',
  average: TERMS.averageOfCategory.term,
  budget: TERMS.budgetOfCategory.term,
  change: TERMS.changeOfProposal.term,
} as const;

/**
 * The help of a column title: a question-mark icon in the primary color with the definition of
 * `term` (H-4, spec #450). No table of this file sorts, so the icon takes the keyboard focus.
 */
const termHelp = (term: Term) => helpTooltip(term.term, tooltipText(term), false);

/** A column of EuiBasicTable with the term as its title and the help of the term. */
const termColumn = (term: Term) => ({ name: term.term, nameTooltip: termHelp(term) });

/**
 * The short name of an account or a category. The full account is in a tooltip on an element
 * that the keyboard reaches (F-12, PG-12; no HTML `title` attribute: spec #450, Q3).
 */
function AccountName({ name, account }: { name: string; account: string }) {
  if (name === account) return <>{name}</>;
  return (
    <EuiToolTip content={account}>
      <span tabIndex={0}>{name}</span>
    </EuiToolTip>
  );
}
// Widths in em (PG-6): the name of a category, and an amount ("−12.345 €").
const NAME_MIN_WIDTH = '14em';
const AMOUNT_MIN_WIDTH = '8em';

/** The keys of the debts and of the usual month in the provider. The page "Kennzahlen" uses them too. */
export const DEBTS_KEY = 'debts';
export const loadDebts = (source: DataSource) => source.debts();
/** The key of the usual month with the saving accounts `saving`. */
export const usualMonthKey = (saving: string[]) => `usualMonth:${saving.join(',')}`;
export const USUAL_MONTH_KEY = usualMonthKey([]);
/** The key of the balances of the accounts in the provider. The page "Kennzahlen" uses it too. */
export const BALANCES_KEY = 'accountBalances';
export const loadBalances = (source: DataSource) => source.accountBalances();

function Amount({ value, signed = false, bold = false }: { value: number; signed?: boolean; bold?: boolean }) {
  // PG-5 and PG-7: an amount stays on one line, with digits of equal width (EUI utility classes,
  // IM-2). A sum is bold: <strong> has the bold weight of the EUI theme.
  const Element = bold ? 'strong' : 'span';
  return <Element className="eui-textNumber eui-textNoWrap">{signed ? formatSignedAmount(value) : formatWholeAmount(value)}</Element>;
}

interface SearchedContentProps<T> {
  search: TableSearch<T>;
  /** The empty state of a search without a match (ST-2). */
  noResults: PlanSearch<T>['noResults'];
  'data-test-subj': string;
  /** The table, or the tables of one search. */
  children: ReactNode;
}

/**
 * The toolbar of a table and its count line (TB-13, TB-2), then the table. Without a match, the
 * empty state replaces the count line and the table. Without rows, there is nothing to search.
 */
function SearchedContent<T>({ search, noResults, 'data-test-subj': testSubject, children }: SearchedContentProps<T>) {
  const isEmpty = search.items.length === 0;
  return (
    <>
      {/* Announces the error of the search. Present from the first render (utilities/accessibility/). */}
      <EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>
      {!isEmpty && (
        <>
          <TableToolbar search={search} />
          <EuiSpacer size="m" />
        </>
      )}
      {!isEmpty && search.matches.length === 0 ? (
        // PG-17, PG-18: under a panel title, the title of the empty state is h3, 16 px at maximum.
        <EuiEmptyPrompt
          hasBorder={false}
          titleSize="xs"
          title={<h3>{noResults.title}</h3>}
          body={<p>{noResults.body}</p>}
          actions={<EuiButton onClick={search.resetFilters}>{RESET_FILTERS_LABEL}</EuiButton>}
        />
      ) : (
        <>
          <TableCount search={search} data-test-subj={testSubject} />
          <EuiSpacer size="s" />
          {children}
        </>
      )}
    </>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <EuiPanel hasBorder>
      {/* PG-20: the tabs are not inside a section, so the first heading in a tab is h2. */}
      <EuiTitle size="xs">
        <h2>{title}</h2>
      </EuiTitle>
      {subtitle && (
        <EuiText size="s">
          <p>{subtitle}</p>
        </EuiText>
      )}
      <EuiSpacer size="m" />
      {children}
    </EuiPanel>
  );
}

/** The 4 amounts of a row of the overview, after its name. */
function overviewCells(values: OverviewSums, Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell, bold: boolean, noun: PlanNoun) {
  // EuiTableFooterCell has no mobile header: the table never collapses to cards.
  const mobile = (header: string) => (Cell === EuiTableRowCell ? { mobileOptions: { header } } : {});
  return (
    <>
      <Cell align="right" {...mobile(COLUMNS.average)}>
        <Amount value={values.average} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(COLUMNS.budget)}>
        <Amount value={values.budget} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(noun)}>
        <Amount value={values.proposal} bold={bold} />
      </Cell>
      <Cell align="right" {...mobile(COLUMNS.change)}>
        <Amount value={values.change} signed bold={bold} />
      </Cell>
    </>
  );
}

interface OverviewTableProps {
  noun: PlanNoun;
  /** The caption of the table for a screen reader. */
  caption: string;
  /** The groups of the rows. A group with a name shows a group row with its sums. */
  groups: Array<{ name?: string; rows: OverviewRow[] } & OverviewSums>;
  sums: OverviewSums;
}

/** One table of the overview: income or expenses, never both (F-3). */
function OverviewTable({ noun, caption, groups, sums }: OverviewTableProps) {
  const { euiTheme } = useEuiTheme();
  return (
    <EuiTable tableLayout="auto" scrollableInline compressed responsiveBreakpoint={false}>
      <EuiScreenReaderOnly>
        <caption>{caption}</caption>
      </EuiScreenReaderOnly>
      <EuiTableHeader>
        <EuiTableHeaderCell scope="col" minWidth={NAME_MIN_WIDTH}>
          {COLUMNS.category}
        </EuiTableHeaderCell>
        {/* H-4, PG-5: the definition of a term is a question-mark icon with a tooltip after the title. */}
        <EuiTableHeaderCell scope="col" align="right" minWidth={AMOUNT_MIN_WIDTH} tooltipProps={termHelp(TERMS.averageOfCategory)}>
          {COLUMNS.average}
        </EuiTableHeaderCell>
        <EuiTableHeaderCell scope="col" align="right" minWidth={AMOUNT_MIN_WIDTH} tooltipProps={termHelp(TERMS.budgetOfCategory)}>
          {COLUMNS.budget}
        </EuiTableHeaderCell>
        <EuiTableHeaderCell scope="col" align="right" minWidth={AMOUNT_MIN_WIDTH}>
          {noun}
        </EuiTableHeaderCell>
        <EuiTableHeaderCell scope="col" align="right" minWidth={AMOUNT_MIN_WIDTH} tooltipProps={termHelp(CHANGE_TERM[noun])}>
          {COLUMNS.change}
        </EuiTableHeaderCell>
      </EuiTableHeader>
      <EuiTableBody>
        {groups.map((group) => [
          group.name !== undefined && (
            <EuiTableRow key={`group-${group.name}`} data-test-subj="overviewGroupRow">
              <EuiTableRowCell setScopeRow mobileOptions={{ header: COLUMNS.category }}>
                <strong>{group.name}</strong>
              </EuiTableRowCell>
              {overviewCells(group, EuiTableRowCell, true, noun)}
            </EuiTableRow>
          ),
          ...group.rows.map((row) => (
            <EuiTableRow key={row.account}>
              <EuiTableRowCell setScopeRow mobileOptions={{ header: COLUMNS.category }}>
                {/* A row of a group with a name is indented under its group row. F-12: the full account is the tooltip. */}
                <span style={group.name !== undefined ? { paddingInlineStart: euiTheme.size.m } : undefined} /* ui-standard-ignore: IM-2 e: PT-13 indents a member row, EuiTableRowCell has no indent prop */>
                  <AccountName name={row.label} account={row.account} />
                </span>
              </EuiTableRowCell>
              {overviewCells(row, EuiTableRowCell, false, noun)}
            </EuiTableRow>
          )),
        ])}
      </EuiTableBody>
      <EuiTableFooter>
        <EuiTableFooterCell>
          <strong>Summe</strong>
        </EuiTableFooterCell>
        {overviewCells(sums, EuiTableFooterCell, true, noun)}
      </EuiTableFooter>
    </EuiTable>
  );
}

/** The search text of a table, and the function that changes it (`useHashParam`). */
type SearchText = ReturnType<typeof useHashParam>;

interface OverviewTabProps {
  proposal: PlanProposal;
  source: TodayData;
  noun: PlanNoun;
  query: SearchText;
}

function OverviewTab({ proposal, source, noun, query: [query, onQueryChange] }: OverviewTabProps) {
  const { usual, book } = source;
  const data = useMemo(() => overview(proposal, usual, book, noun), [proposal, usual, book, noun]);
  const items = useMemo(() => categoryItems(data), [data]);
  const { schema, noResults } = CATEGORY_SEARCH[noun];
  // One search for both tables. The group rows and "Summe" sum only the matching rows (PT-13).
  const search = useTableSearch({ schema, items, query, onQueryChange });
  const { income, expenses } = useMemo(
    () => (search.hasFilter ? matchingOverview(data, new Set(search.matches.map((item) => item.account))) : data),
    [data, search.hasFilter, search.matches],
  );
  // During a search, a table without a match does not show. Without one, each table shows.
  const showsIncome = !search.hasFilter || income.rows.length > 0;
  const showsExpenses = !search.hasFilter || expenses.groups.length > 0;
  // H-35: the text line directly below a table.
  const note = (text: string | null) => text && <DataNote data-test-subj="proposalNote">{text}</DataNote>;
  return (
    <Section title="Einnahmen und Ausgaben pro Monat" subtitle={data.period}>
      <SearchedContent search={search} noResults={noResults} data-test-subj="planCategoryCount">
        {/* The count line counts both tables, so it stands apart from the heading of the first one. */}
        <EuiSpacer size="s" />
        {showsIncome && (
          <>
            <EuiTitle size="xxs">
              <h3>Einnahmen</h3>
            </EuiTitle>
            <EuiSpacer size="s" />
            <OverviewTable
              noun={noun}
              caption={`Einnahmen pro Monat in €: Durchschnitt, Budget und ${noun}, nach Kategorie`}
              groups={[{ rows: income.rows, ...income.sums }]}
              sums={income.sums}
            />
            {note(income.notEachMonth)}
          </>
        )}
        {showsIncome && showsExpenses && <EuiSpacer size="l" />}
        {showsExpenses && (
          <>
            <EuiTitle size="xxs">
              <h3>Ausgaben</h3>
            </EuiTitle>
            <EuiSpacer size="s" />
            <OverviewTable
              noun={noun}
              caption={`Ausgaben pro Monat in €: Durchschnitt, Budget und ${noun}, nach Gruppe und Kategorie`}
              groups={expenses.groups}
              sums={expenses.sums}
            />
            {note(expenses.notEachMonth)}
          </>
        )}
      </SearchedContent>
      <EuiSpacer size="l" />
      {/* A fact of the plan: it does not follow the search. */}
      <EuiDescriptionList
        type="column"
        compressed
        columnWidths={[1, 2]}
        listItems={[
          { title: 'Einnahmen minus Ausgaben, Durchschnitt', description: <Amount value={data.balance.average} signed /> },
          { title: `Einnahmen minus Ausgaben, ${noun}`, description: <Amount value={data.balance.proposal} signed /> },
        ]}
      />
    </Section>
  );
}

interface MonthsTabProps {
  proposal: PlanProposal;
  noun: PlanNoun;
  source: TodayData;
  year: number;
  years: number[];
  onSelectYear: (year: number) => void;
  query: SearchText;
}

function MonthsTab({ proposal, noun, source, year, years, onSelectYear, query: [query, onQueryChange] }: MonthsTabProps) {
  // Each button needs an id that is unique on the page: the id goes into the DOM.
  const prefix = `${useId()}-`;
  const { book } = source;
  const config = useMemo(() => planGrid(proposal, book, year, noun), [proposal, book, year, noun]);
  return (
    <Section title="Ausgaben nach Kategorie und Monat">
      <MonthGrid
        config={config}
        search={{ query, onQueryChange, label: CATEGORY_SEARCH_LABEL, noResults: NO_CATEGORY }}
        emptyTitleLevel={3}
        controls={
          // PG-3: a button group for the year when the plan covers more than one year.
          years.length > 1 ? (
            <EuiButtonGroup
              legend="Jahr des Plans"
              variant="selection"
              type="single"
              idSelected={`${prefix}${year}`}
              onChange={(id) => onSelectYear(Number(id.slice(prefix.length)))}
            >
              {years.map((value) => (
                <EuiButton key={value} id={`${prefix}${value}`}>
                  {String(value)}
                </EuiButton>
              ))}
            </EuiButtonGroup>
          ) : undefined
        }
      />
    </Section>
  );
}

interface AccountsTabProps {
  proposal: PlanProposal;
  source: TodayData;
  /** The search text of "Konten". */
  query: SearchText;
  /** The search text of "Schulden im Plan". */
  debtQuery: SearchText;
}

function AccountsTab({ proposal, source, query, debtQuery }: AccountsTabProps) {
  const accounts = useMemo(() => accountRows(source.balances, source.debts), [source.balances, source.debts]);
  const debts = useMemo(() => debtRows(proposal, source.debts), [proposal, source.debts]);
  const accountSearch = useTableSearch({ schema: ACCOUNT_SEARCH.schema, items: accounts, query: query[0], onQueryChange: query[1] });
  const debtConfig = useMemo(() => debtSearchOf(source.book.today), [source.book.today]);
  const debtSearch = useTableSearch({ schema: debtConfig.schema, items: debts, query: debtQuery[0], onQueryChange: debtQuery[1] });
  // "Summe" is the sum of the rows that show (PG-8).
  const total = (pick: (row: DebtPlanRow) => number) => debtSearch.matches.reduce((sum, row) => sum + pick(row), 0);
  return (
    <>
      <Section title="Konten" subtitle={`Stand ${formatLongDate(source.balances.as_of)}.`}>
        <SearchedContent search={accountSearch} noResults={ACCOUNT_SEARCH.noResults} data-test-subj="planAccountCount">
          <EuiBasicTable<AccountRow>
            tableCaption="Konten mit Saldo in €, Zinssatz und Mindestrate"
            items={accountSearch.matches}
            itemId="account"
            tableLayout="auto"
            scrollableInline
            responsiveBreakpoint={false}
            noItemsMessage="Das Haushaltsbuch hat kein Konto mit einem Saldo."
            columns={[
              { name: 'Konto', minWidth: NAME_MIN_WIDTH, render: (row: AccountRow) => <AccountName name={row.name} account={row.account} /> },
              // F-3: a view with assets and debts shows a debt with "−".
              { ...termColumn(TERMS.balanceOfPlanAccount), align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <Amount value={row.balance} /> },
              { ...termColumn(TERMS.interestRate), align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <span className="eui-textNumber eui-textNoWrap">{row.rate}</span> },
              { ...termColumn(TERMS.minimumPayment), align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: AccountRow) => <span className="eui-textNumber eui-textNoWrap">{row.minimum}</span> },
            ]}
          />
        </SearchedContent>
      </Section>
      {debts.length > 0 && (
        <>
          <EuiSpacer size="l" />
          <Section title="Schulden im Plan">
            <SearchedContent search={debtSearch} noResults={debtConfig.noResults} data-test-subj="planDebtCount">
              <EuiBasicTable<DebtPlanRow>
                tableCaption="Schulden im Plan: Schuld heute, Zinssatz, Zinsen im Plan und Monat der letzten Zahlung"
                items={debtSearch.matches}
                itemId="account"
                tableLayout="auto"
                scrollableInline
                responsiveBreakpoint={false}
                columns={[
                  {
                    name: 'Konto',
                    minWidth: NAME_MIN_WIDTH,
                    render: (row: DebtPlanRow) => <AccountName name={row.name} account={row.account} />,
                    footer: <strong>Summe</strong>,
                  },
                  {
                    name: 'Schuld heute',
                    align: 'right',
                    minWidth: AMOUNT_MIN_WIDTH,
                    render: (row: DebtPlanRow) => <Amount value={row.balance} />,
                    footer: <Amount value={total((row) => row.balance)} bold />,
                  },
                  { ...termColumn(TERMS.interestRate), align: 'right', minWidth: AMOUNT_MIN_WIDTH, render: (row: DebtPlanRow) => <span className="eui-textNumber eui-textNoWrap">{row.rate}</span> },
                  {
                    ...termColumn(TERMS.interestInPlan),
                    align: 'right',
                    minWidth: AMOUNT_MIN_WIDTH,
                    render: (row: DebtPlanRow) => <Amount value={row.interest} />,
                    footer: <Amount value={total((row) => row.interest)} bold />,
                  },
                  { name: 'Letzte Zahlung', minWidth: '10em', render: (row: DebtPlanRow) => <span className="eui-textNoWrap">{row.lastPayment}</span> },
                ]}
              />
            </SearchedContent>
          </Section>
        </>
      )}
    </>
  );
}

/** The numbers of today that the tabs show next to the proposal. */
interface TodayData {
  usual: Awaited<ReturnType<DataSource['usualMonth']>>;
  debts: Awaited<ReturnType<DataSource['debts']>>;
  balances: Awaited<ReturnType<DataSource['accountBalances']>>;
  book: Awaited<ReturnType<typeof loadReportData>>['books'][number];
}

/** The numbers of today, or the first state of a load that has no data. */
function useTodayData(proposal: PlanProposal): BookData<TodayData> {
  const saving = savingAccounts(proposal);
  // The key has the saving accounts: 2 drafts with different saving accounts have 2 usual months.
  const usual = useBookData(usualMonthKey(saving), (source) => source.usualMonth(saving));
  const debts = useBookData(DEBTS_KEY, loadDebts);
  const balances = useBookData(BALANCES_KEY, loadBalances);
  const report = useBookData(REPORT_KEY, loadReportData);
  for (const state of [usual, debts, balances, report] as Array<BookData<unknown>>) {
    if (hasNoData(state)) return state;
  }
  if (usual.status !== 'ready' || debts.status !== 'ready' || balances.status !== 'ready' || report.status !== 'ready') {
    return { status: 'loading' };
  }
  return { status: 'ready', data: { usual: usual.data, debts: debts.data, balances: balances.data, book: report.data.books[0] } };
}

export interface ProposalViewProps {
  proposal: PlanProposal;
  /** The word for the amounts. The default: "Vorschlag". */
  noun?: PlanNoun;
  /** The title of the first panel. The default: the noun. */
  title?: string;
  /** The facts of the first panel. The default: the facts of the proposal. */
  facts?: Fact[];
  /** The selected tab. The page reads it from the URL hash (PG-3). */
  tab: ProposalTabId;
  /** The selected year of the tab "Kategorien und Monate". Not a year of the plan: the first year. */
  year?: number;
  /** The hash of the page with a tab and a year. */
  hashOf: (tab: ProposalTabId, year?: number) => string;
  /** Called with the new hash when the user selects a year. */
  onNavigate: (hash: string) => void;
}

export function ProposalView({ proposal, noun = 'Vorschlag', title = noun, facts, tab, year, hashOf, onNavigate }: ProposalViewProps) {
  const today = useTodayData(proposal);
  // The search texts of the open tab are in the address (PG-3). A second table has its own parameter.
  const query = useHashParam(SEARCH_PARAM);
  const debtQuery = useHashParam(DEBT_SEARCH_PARAM);
  const chart = debtChart(proposal);
  const years = planYears(proposal);
  const shownYear = year !== undefined && years.includes(year) ? year : years[0];
  // The first year is the default and has no part in the hash.
  const hashYear = (value: number) => (value === years[0] ? undefined : value);

  const withSearch = (hash: string) => withHashParam(withHashQuery(hash, query[0]), DEBT_SEARCH_PARAM, debtQuery[0]);

  let content: ReactNode;
  if (today.status === 'loading') {
    content = <EuiSkeletonText lines={8} isLoading contentAriaLabel="Zahlen des Haushaltsbuchs werden geladen" />;
  } else if (today.status !== 'ready') {
    const state = today.status === 'noBook' ? ERROR_STATES.tool : ERROR_STATES[today.kind];
    content = (
      <EuiCallOut
        color="danger"
        iconType="warning"
        title="Die Seite kann die Zahlen des Haushaltsbuchs nicht lesen"
        text={
          <p>
            Der {noun} und das Diagramm sind vollständig. <CommandTextView text={state.body} />
          </p>
        }
      />
    );
  } else if (tab === 'monate') {
    content = (
      <MonthsTab
        proposal={proposal}
        noun={noun}
        source={today.data}
        year={shownYear}
        years={years}
        // A new year keeps the search.
        onSelectYear={(value) => onNavigate(withSearch(hashOf('monate', hashYear(value))))}
        query={query}
      />
    );
  } else if (tab === 'konten') {
    content = <AccountsTab proposal={proposal} source={today.data} query={query} debtQuery={debtQuery} />;
  } else {
    content = <OverviewTab proposal={proposal} source={today.data} noun={noun} query={query} />;
  }

  return (
    <>
      {/* V-18: the panel tells that the result of Claude is a proposal. */}
      <EuiPanel hasBorder>
        <EuiTitle size="xs">
          <h2>{title}</h2>
        </EuiTitle>
        <EuiSpacer size="s" />
        <EuiDescriptionList type="column" compressed columnWidths={[1, 2]} listItems={facts ?? proposalFacts(proposal)} />
      </EuiPanel>
      {chart && (
        <>
          <EuiSpacer size="l" />
          <TimeChart {...chart} />
        </>
      )}
      <EuiSpacer size="l" />
      <EuiTabs size="m" aria-label={`Zahlen des ${noun}s`}>
        {PROPOSAL_TABS.map((item) => (
          <EuiTab
            key={item.id}
            // The year stays in the hash while the user changes the tab. The search does not: each
            // tab has its own fields. The link of the open tab keeps it.
            href={item.id === tab ? withSearch(hashOf(item.id, hashYear(shownYear))) : hashOf(item.id, hashYear(shownYear))}
            isSelected={item.id === tab}
          >
            {item.label}
          </EuiTab>
        ))}
      </EuiTabs>
      <EuiSpacer size="l" />
      {content}
    </>
  );
}
