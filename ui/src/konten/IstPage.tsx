// Page "Konten › Ist" (#konten/ist, spec #459): the movements of the accounts and categories in a
// period. From top to bottom: the page header with the period control (FL-8), the line chart
// (TimeChart, PT-12, kontenplanChart.ts) or its empty state (spec #456, D5), the heading of the
// entries, and the entries (PT-10) with the search toolbar (TB-13). The filter "Konto" is the first
// button of the filter row (AccountFilter.tsx). It is a filter of the page: the chart and the
// entries follow it (D7). A row of the entries opens the details of its entry in DetailFlyout (PT-8).
// The hash keeps the accounts, the period and the search text (PG-3):
// "#konten/ist?von=2026-07&bis=2026-12&q=miete&konto=Assets:Bank:Giro,Expenses:Wohnen".
// EUI pages (read December 2026 and January 2027, CR-15, IM-1): the pages of ListTable.tsx,
// DetailFlyout.tsx, PeriodControl.tsx, TimeChart.tsx and AccountFilter.tsx;
// components/layout/flex/ (EuiFlexGroup with `wrap`, `responsive={false}` and
// `alignItems="baseline"`; EuiFlexItem `grow={false}`), components/containers/panel/ (`hasBorder`),
// components/display/empty-prompt/ (a title and 1 or 2 sentences; one action; `hasBorder`,
// `titleSize`; transparent inside a panel), components/navigation/link/ (EuiLink with `href`),
// components/navigation/buttons/filter-group/ (EuiFilterGroup around a filter button),
// components/display/title/, components/display/text/, components/templates/page-template/.
// Rules: PG-1 (title and a description of one sentence), V-11 and the glossary (the title is the
// menu label "Ist"), B-3 and D-27 (the chart at the top with the full width), FL-8 (one period
// control in the page header), FL-9 (the active filter shows near the content, with the action
// "Alle Konten anzeigen"; D7: the exception for a filter of the page), F-3 (the amounts of a
// category are positive), F-12 (short names), ST-1 and ST-2 (empty states), ST-4 (skeleton while
// the book loads), E-15 and E-16 (states without data, error banner), S-9 (one button "Dieses
// Jahr anzeigen"), spec #133 F4 (the UI only reads).
// The page reads the book only through the data layer (src/data/): `useBookData` with the loader
// of the report.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiEmptyPrompt,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPageTemplate,
  EuiPanel,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import type { Period } from '../budget/model';
import { periodText } from '../budget/overview';
import { actualRanges, parsePeriod, periodQuery } from '../budget/period';
import { PeriodControl } from '../budget/PeriodControl';
import { TimeChart } from '../chart/TimeChart';
import { useBookData } from '../data/BookData';
import { formatAmount, formatCount } from '../format';
import { findItemLink } from '../list/columns';
import { SEARCH_PARAM } from '../list/hashQuery';
import { ListTable } from '../list/ListTable';
import { useHashParam } from '../list/useHashParam';
import { entriesOfPeriod } from '../report/entries';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { AccountFilter, SHOW_ALL_ACCOUNTS } from './AccountFilter';
import {
  IST_HASH,
  accountsOfHash,
  accountsOfParam,
  queryOf,
  selectedNodes,
  selectionKind,
  selectionNode,
  selectionNoun,
  withAccounts,
} from './accountSelection';
import { newestEntryYear } from './accountStats';
import { accountTree, amountInNode, calendarYear, entriesOfNode, runningYear, type AccountNode } from './accountTree';
import { EntryDetails } from './EntryDetails';
import { entryListConfig, entryRows, type EntryRow } from './entryList';
import { kontenplanChart, type KontenplanChart } from './kontenplanChart';

// The address of the page is in accountSelection.ts, beside the functions that write a selection into it.
export { IST_HASH };
export const IST_TITLE = 'Ist';
export const IST_DESCRIPTION = 'Die Bewegungen deiner Konten und Kategorien im Zeitraum, mit allen Einträgen.';
/** The heading of the entries without a selected row. */
export const ALL_ACCOUNTS = 'Alle Konten';
/** The empty state of the entries of a period without an entry of the selection (ST-2). */
export const NO_ENTRIES_IN_PERIOD = 'Keine Einträge in diesem Zeitraum';
/** The action of the empty state of a period: the period "Dieses Jahr" (ST-2, FL-8). */
export const SHOW_THIS_YEAR = 'Dieses Jahr anzeigen';
/** The action of the empty state of a period for a year that is not the running year (D11): "Jahr 2025 anzeigen". */
export const showYearLabel = (year: string) => `Jahr ${year} anzeigen`;
/** The empty state of a selection without an entry in any year (D11). */
export const NO_ENTRIES = 'Keine Einträge';
/** The text at the place of the chart for a selection of accounts and categories together (D10). */
export const MIXED_SELECTION = {
  title: 'Kein Diagramm für diese Auswahl',
  body: 'Ein Diagramm zeigt Konten oder Kategorien. Wähle im Filter „Konto“ nur Konten oder nur Kategorien aus.',
};

/**
 * The description of the two empty states of the entries (ST-2, D11, V-5): one sentence that names
 * the selection and, with `period`, the period. Without a selected row, the sentence names the
 * book. One row has its short name and a verb in the singular. More rows have a verb in the plural.
 */
export function noEntryText(nodes: readonly AccountNode[], period?: Period): string {
  const subject =
    nodes.length === 0
      ? 'Das Haushaltsbuch hat'
      : nodes.length === 1
        ? `${nodes[0].name} hat`
        : `Die ${formatCount(nodes.length)} ausgewählten ${selectionNoun(nodes)} haben`;
  return `${subject}${period ? ` für ${periodText(period)}` : ''} keinen Eintrag.`;
}

/** The period of the hash, or `undefined` when the hash has no correct period: the page shows "Dieses Jahr". */
export function periodOfHash(subPath: string | undefined, last: string): Period | undefined {
  const none = { from: '', to: '' };
  const period = parsePeriod(queryOf(subPath), none, last);
  return period === none ? undefined : period;
}

/** "Saldo: 1.234,56 €" for an account, "Summe: …" for a category, nothing without an amount. */
export function amountText(node: AccountNode): string | undefined {
  if (node.amount === null) return undefined;
  return `${node.isCategory ? 'Summe' : 'Saldo'}: ${formatAmount(node.amount)}`;
}

/** The first month of the month fields: Jänner of the year of the oldest entry or account. */
function firstMonthOf(entries: readonly { date: string }[], accounts: readonly { open: string }[], today: string): string {
  const years = [...entries.map((entry) => entry.date), ...accounts.map((account) => account.open), today].map((date) => date.slice(0, 4));
  return `${years.reduce((min, year) => (year < min ? year : min))}-01`;
}

/** The current hash of the page: the address without a hash is the page without a parameter. */
const currentHash = () => (window.location.hash.startsWith(IST_HASH) ? window.location.hash : IST_HASH);

/**
 * An empty state of the entries with the filter "Konto" above it (ST-2, D11). `ListTable` shows no
 * toolbar for a list without a row, so the page shows the filter itself: the user can change the
 * selection.
 */
function EntriesEmptyState({ filter, heading, body, action }: { filter: ReactNode; heading: string; body: string; action?: ReactNode }) {
  return (
    <>
      <EuiFlexGroup responsive={false}>
        <EuiFlexItem grow={false}>
          <EuiFilterGroup>{filter}</EuiFilterGroup>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiEmptyPrompt hasBorder={false} titleSize="xs" title={<h3>{heading}</h3>} body={<p>{body}</p>} actions={action} />
    </>
  );
}

export interface IstPageProps {
  /** The rest of the hash after "#konten/ist": "?von=&bis=", "?q=" and "?konto=" (PG-3). */
  subPath?: string;
}

export function IstPage({ subPath }: IstPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  // D5: the page shows the filter "Konto" at 3 places (the list and 2 empty states). The page keeps
  // the open state of its popover, so that the popover stays open when a click changes the place.
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [query, changeQuery] = useHashParam(SEARCH_PARAM);

  // The export writes one book with each entry of all years. The newest book is the book.
  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  // FL-8: "Dieses Jahr" at first; each range ends in the month of the last booked day.
  const today = book?.today;
  const running = today?.slice(0, 7);
  const hashPeriod = running ? periodOfHash(subPath, running) : undefined;
  const period = useMemo<Period | undefined>(
    () => (today ? (hashPeriod ?? runningYear(today)) : undefined),
    // The period changes only with its two months.
    [today, hashPeriod?.from, hashPeriod?.to],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const first = useMemo(() => (book ? firstMonthOf(book.entries, book.accounts, book.today) : undefined), [book]);
  const tree = useMemo(
    () =>
      book && period
        ? accountTree({ accounts: book.accounts, entries: book.entries, categories: book.categories, today: book.today, period })
        : [],
    [book, period],
  );

  // D7: the accounts of the address. A name that the book does not have is ignored.
  const accountKey = accountsOfHash(subPath).join(',');
  const nodes = useMemo(() => selectedNodes(tree, accountsOfParam(accountKey)), [tree, accountKey]);
  const selectedIds = useMemo(() => nodes.map((node) => node.id), [nodes]);
  const selected = useMemo(() => selectionNode(nodes), [nodes]);
  const isMixed = selectionKind(nodes) === 'mixed';

  // The entries of the selection in all years. Without a selection: each entry of the book.
  const selectionEntries = useMemo(() => (book ? (selected ? entriesOfNode(book.entries, selected) : book.entries) : []), [book, selected]);
  const entries = useMemo<EntryRow[]>(() => {
    if (!book || !period) return [];
    return entryRows(entriesOfPeriod(selectionEntries, period.from, period.to), book.categories).map((row) => {
      // D9: one selected row shows the amount in that row. A group shows the amount of the journal.
      const amount = selected ? amountInNode(row.entry, selected) : undefined;
      return amount === undefined ? row : { ...row, amount };
    });
  }, [book, selectionEntries, period, selected]);
  const { chart, empty: chartEmpty } = useMemo<KontenplanChart>(
    () =>
      book && period && !isMixed
        ? kontenplanChart({ tree, selected, entries: book.entries, period, today: book.today })
        : { chart: null, empty: null },
    [book, tree, selected, period, isMixed],
  );

  // A new selection keeps the period and the search text. A new period keeps the selection and
  // the search text (PG-3, D7).
  const selectAccounts = useCallback((ids: string[]) => {
    window.location.hash = withAccounts(currentHash(), ids);
  }, []);
  const selectPeriod = useCallback(
    (next: Period) => {
      window.location.hash = withAccounts(`${IST_HASH}${periodQuery(next, queryOf(currentHash()))}`, selectedIds);
    },
    [selectedIds],
  );
  const periodControl =
    period && first && running ? (
      <PeriodControl key="period" period={period} ranges={ranges} first={first} last={running} onChange={selectPeriod} />
    ) : null;
  const title = selected?.name ?? ALL_ACCOUNTS;
  const listConfig = useMemo(() => entryListConfig({ title, today, accountFilter: false }), [title, today]);

  // A new selection closes the details of an entry.
  useEffect(() => setOpenId(undefined), [accountKey]);
  const openItem = useCallback((row: EntryRow) => setOpenId(row.id), []);
  const close = useCallback(() => setOpenId(undefined), []);
  const open = openId === undefined ? undefined : entries.find((row) => row.id === openId);

  const header = (
    <EuiPageTemplate.Header
      pageTitle={IST_TITLE}
      description={IST_DESCRIPTION}
      rightSideItems={[...(periodControl ? [periodControl] : []), ...(data?.isDemo ? [<EuiBadge key="badge">Testbuch</EuiBadge>] : [])]}
    />
  );

  if (hasNoData(report)) {
    return (
      <>
        {header}
        <PageState state={report} />
      </>
    );
  }

  const isLoading = data === null;
  const hasNoEntryInPeriod = period !== undefined && today !== undefined && entries.length === 0 && selectionEntries.length > 0;
  // D11: a selection without an entry in any year. Without a selection, the list shows its own
  // empty state of the first use.
  const hasNoEntry = selected !== undefined && book !== undefined && selectionEntries.length === 0;
  // D11: the action of a period without an entry shows the year of the newest entry of the
  // selection.
  const newestYear = newestEntryYear(selectionEntries);
  const isNewestInRunningYear = newestYear === today?.slice(0, 4);
  const newestYearButton =
    today && newestYear ? (
      <EuiButton fill onClick={() => selectPeriod(isNewestInRunningYear ? runningYear(today) : calendarYear(newestYear))}>
        {isNewestInRunningYear ? SHOW_THIS_YEAR : showYearLabel(newestYear)}
      </EuiButton>
    ) : undefined;
  const selectedAmount = selected && !selected.isGroup ? amountText(selected) : undefined;
  const accountFilter = (
    <AccountFilter tree={tree} selected={selectedIds} onChange={selectAccounts} isOpen={isFilterOpen} onOpenChange={setIsFilterOpen} />
  );
  // S-9: one button "Dieses Jahr anzeigen" on the page.
  const thisYearButton =
    hashPeriod && today ? (
      <EuiButton fill onClick={() => selectPeriod(runningYear(today))}>
        {SHOW_THIS_YEAR}
      </EuiButton>
    ) : undefined;
  // D10, spec #456 D5: what stands at the place of the chart when the page has no chart.
  const chartNote = isMixed ? MIXED_SELECTION : chartEmpty;
  return (
    <>
      {header}
      <EuiPageTemplate.Section>
        {data?.loadError && <LoadErrorBanner error={data.loadError} shownBy="die Seite „Ist“" />}
        {/* PT-12: the chart at the top with the full width, for a period of 2 months or more. */}
        {chart && (
          <>
            <TimeChart {...chart} height={260} />
            <EuiSpacer size="l" />
          </>
        )}
        {/* ST-1, ST-2: no chart for this selection or this period. The panel has the full width, as
            the panel of the chart; the prompt inside it has no border. */}
        {chartNote && (
          <>
            <EuiPanel hasBorder>
              <EuiEmptyPrompt
                hasBorder={false}
                titleSize="xs"
                title={<h2>{chartNote.title}</h2>}
                body={<p>{chartNote.body}</p>}
                actions={!isMixed && !hasNoEntryInPeriod ? thisYearButton : undefined}
              />
            </EuiPanel>
            <EuiSpacer size="l" />
          </>
        )}
        {/* D8, FL-9: the heading names the selection, with the action that removes it. */}
        <EuiFlexGroup gutterSize="m" responsive={false} wrap alignItems="baseline">
          <EuiFlexItem grow={false}>
            <EuiTitle size="m">
              <h2>{title}</h2>
            </EuiTitle>
          </EuiFlexItem>
          {nodes.length > 1 && (
            <EuiFlexItem grow={false}>
              <EuiText size="s" color="subdued" data-test-subj="istSelectionNames">
                {nodes.map((node) => node.name).join(', ')}
              </EuiText>
            </EuiFlexItem>
          )}
          {selected && (
            <EuiFlexItem grow={false}>
              <EuiLink href={withAccounts(currentHash(), [])}>{SHOW_ALL_ACCOUNTS}</EuiLink>
            </EuiFlexItem>
          )}
          {selectedAmount && (
            <EuiFlexItem grow={false}>
              <EuiText size="s" className="eui-textNumber eui-textNoWrap" data-test-subj="istAmount">
                {selectedAmount}
              </EuiText>
            </EuiFlexItem>
          )}
        </EuiFlexGroup>
        <EuiSpacer size="m" />
        {hasNoEntryInPeriod ? (
          // ST-2: a different period can have entries.
          <EntriesEmptyState filter={accountFilter} heading={NO_ENTRIES_IN_PERIOD} body={noEntryText(nodes, period)} action={newestYearButton} />
        ) : hasNoEntry ? (
          <EntriesEmptyState
            filter={accountFilter}
            heading={NO_ENTRIES}
            body={noEntryText(nodes)}
            action={
              <EuiButton fill href={withAccounts(currentHash(), [])}>
                {SHOW_ALL_ACCOUNTS}
              </EuiButton>
            }
          />
        ) : (
          <ListTable
            config={listConfig}
            items={entries}
            isLoading={isLoading}
            onOpenItem={openItem}
            openItemId={open?.id}
            onCloseItem={close}
            query={query}
            onQueryChange={changeQuery}
            pageFilters={accountFilter}
          />
        )}
      </EuiPageTemplate.Section>
      {open && <EntryDetails row={open} categories={book?.categories} onClose={close} returnFocusTo={() => findItemLink(open.id)} />}
    </>
  );
}
