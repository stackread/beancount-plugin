// Page "Konten › Kontenplan" (#konten/kontenplan, spec #459): the plan of the accounts. The tree
// of the accounts and categories (PT-17) has the full width, its search toolbar (TB-13, spec #451)
// and the columns "Saldo", "Buchungen", "Erste Buchung" and "Letzte Buchung" (D13). A row opens the
// details of its account in DetailFlyout beside the tree (PT-8, D14, AccountDetails.tsx). The hash
// keeps the open row and the search text of the tree:
// "#konten/kontenplan/Assets:Bank:Giro?baum=giro" (PG-3, D15). It is the address of a selected
// account before spec #459, so an old link still works. The page ignores the parameters "von",
// "bis" and "q" of such a link. The chart, the period control and the entries are on the page "Ist"
// (IstPage.tsx).
// EUI pages (read December 2026 and January 2027, CR-15, IM-1): the pages of TreeTable.tsx,
// SearchTree.tsx and DetailFlyout.tsx; components/display/skeleton/ (EuiSkeletonText with
// `isLoading` and `contentAriaLabel`), components/display/empty-prompt/ (a title and 1 or 2
// sentences; one action), components/forms/selection/switch/ (a static label; `compressed`),
// components/templates/page-template/.
// Rules: PG-1 (title and a description of one sentence), V-11 (the title is the menu label), spec
// #133 Q2, Q10 and Q19 (the two groups, closed accounts), TB-2 (count line), F-11 and H-35 (the
// text under the tree tells the date of the balances and the period of the sums, in 2 sentences),
// F-6 and F-7 (units with their code), F-8 (dates), F-12 (short names), H-4 (the help of a column
// title), H-28 (the new columns are fields of the search), PG-15 (an unknown account shows "Seite
// nicht gefunden" with one action), ST-1, ST-2 and L-22 (empty states: the action only in the
// chat, a slash command in code format), ST-4 (skeleton while the book loads), E-15 and E-16
// (states without data, error banner), spec #133 F4 (the UI only reads).
// The page reads the book only through the data layer (src/data/): `useBookData` with the loader
// of the report.
import { useCallback, useMemo, useState } from 'react';
import { EuiBadge, EuiButton, EuiCode, EuiPageTemplate, EuiSkeletonText, EuiSpacer, EuiSwitch } from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import type { Period } from '../budget/model';
import { periodText } from '../budget/overview';
import { useBookData } from '../data/BookData';
import { formatDate, formatUnits } from '../format';
import { TERMS, tooltipText } from '../help/terms';
import { withHashParam } from '../list/hashQuery';
import { useHashParam } from '../list/useHashParam';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { AccountToken } from '../tree/accountToken';
import { SearchTree, type SearchTreeProps } from '../tree/SearchTree';
import type { TreeTableColumn, TreeTableRow } from '../tree/TreeTable';
import { AccountDetails } from './AccountDetails';
import { accountStats, type AccountStats } from './accountStats';
import { accountTree, findNode, hasClosed, runningYear, shownTree, type AccountNode } from './accountTree';

export const KONTENPLAN_HASH = '#konten/kontenplan';
export const KONTENPLAN_TITLE = 'Kontenplan';
export const KONTENPLAN_DESCRIPTION = 'Alle Konten und Kategorien des Haushaltsbuchs mit ihrem Saldo und ihren Buchungen.';
export const SHOW_CLOSED = 'Geschlossene Konten anzeigen';
export const CLOSED_BADGE = 'Geschlossen';

/** The parameter of the address with the search text of the tree (PG-3). */
const TREE_SEARCH_PARAM = 'baum';

/** The empty state of a book without accounts (ST-2, "Action only in the chat"; L-22). */
export const NO_ACCOUNTS = { title: 'Noch keine Konten', before: 'Ein Konto legst du im Chat mit ', command: '/beancount:onboarding', after: ' an.' };

/** The help of the column "Buchungen" (H-4, H-6): one sentence that starts with the term. */
export const BOOKINGS_HELP = 'Buchungen: die Anzahl der Buchungen des Kontos und seiner Unterkonten in allen Jahren.';

/** The optional columns of the tree (D13). Each one is a field of the search (H-28). */
export const KONTENPLAN_COLUMNS: TreeTableColumn[] = [
  { key: 'count', title: 'Buchungen', type: 'number', help: BOOKINGS_HELP },
  { key: 'first', title: 'Erste Buchung', type: 'date', searchName: 'erste' },
  { key: 'last', title: 'Letzte Buchung', type: 'date', searchName: 'letzte' },
];

/** The hash of a row: the account stays readable, "#konten/kontenplan/Assets:Bank:Giro". */
export function kontenplanHash(id?: string): string {
  return id === undefined ? KONTENPLAN_HASH : `${KONTENPLAN_HASH}/${encodeURIComponent(id).replace(/%3A/gi, ':')}`;
}

/** "Assets:Bank:Giro?q=miete" → "Assets:Bank:Giro". Without a row: `undefined`. */
export function selectedIdOf(subPath?: string): string | undefined {
  const id = (subPath ?? '').split('?')[0];
  if (id === '') return undefined;
  try {
    return decodeURIComponent(id);
  } catch {
    // A wrong escape, for example "100%": the text is the id.
    return id;
  }
}

/**
 * The hash of a row with the search text of the tree (PG-3, D15):
 * "#konten/kontenplan/Assets:Bank:Giro?baum=giro". Without a row: the hash of the page.
 */
export function rowHash(id: string | undefined, treeQuery = ''): string {
  return withHashParam(kontenplanHash(id), TREE_SEARCH_PARAM, treeQuery);
}

/**
 * The text under the tree (F-10, F-11): the date of the balances and the period of the sums.
 * "Konten: Saldo am 07.12.2026, eine Zeile mit Unterkonten zeigt nur den Wert in Euro.
 * Kategorien: Summe für Jänner–Dezember 2026." A parent row shows no positions (spec #452).
 * 2 sentences (H-35). The period is the running year: the page has no period control (D12).
 */
export function explanationText(today: string, period: Period = runningYear(today)): string {
  return `Konten: Saldo am ${formatDate(today)}, eine Zeile mit Unterkonten zeigt nur den Wert in Euro. Kategorien: Summe für ${periodText(period)}.`;
}

/**
 * The rows of TreeTable: the token of the type, the badge of a closed account, the units (F-6)
 * and the numbers of the bookings (D13).
 */
export function treeRows(nodes: readonly AccountNode[], stats: ReadonlyMap<string, AccountStats> = new Map()): TreeTableRow[] {
  return nodes.map((node) => {
    const stat = stats.get(node.id);
    return {
      id: node.id,
      name: node.name,
      amount: node.amount,
      amountNotes: node.units.map((unit) => formatUnits(unit.amount, unit.currency)),
      token: node.tokenType ? <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} /> : undefined,
      badge: node.closed ? CLOSED_BADGE : undefined,
      values: stat ? { count: stat.count, first: stat.first, last: stat.last } : undefined,
      children: node.children.length > 0 ? treeRows(node.children, stats) : undefined,
    };
  });
}

const TREE_TEXTS: SearchTreeProps['texts'] = {
  label: KONTENPLAN_TITLE,
  nameColumn: 'Konto',
  // H-4, H-4b: the definition is in src/help/terms.ts (spec #450).
  amountColumn: TERMS.balanceOfAccount.term,
  amountColumnHelp: tooltipText(TERMS.balanceOfAccount),
  collapse: (name) => `${name} zuklappen`,
  expand: (name) => `${name} aufklappen`,
  // ST-1: only closed accounts without a balance. The switch above the tree shows them.
  empty: { title: 'Keine offenen Konten', body: 'Schalte „Geschlossene Konten anzeigen“ ein. Dann siehst du die geschlossenen Konten.' },
};
const TREE_SEARCH: SearchTreeProps['search'] = {
  texts: { singular: 'Konto oder Kategorie', plural: 'Konten und Kategorien', searchPlaceholder: 'Konten und Kategorien durchsuchen' },
  noResults: { title: 'Kein Konto gefunden', body: 'Die Suche lässt kein Konto und keine Kategorie übrig.' },
};

export interface KontenplanPageProps {
  /** The rest of the hash after "#konten/kontenplan/": the open account and "?baum=" (PG-3). */
  subPath?: string;
}

/** An account that the book does not have (PG-15): one action opens the page without an open row. */
function UnknownAccount() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>Seite nicht gefunden</h2>}
      body={<p>Das Haushaltsbuch hat kein Konto mit dieser Adresse.</p>}
      actions={
        <EuiButton fill href={KONTENPLAN_HASH}>
          {KONTENPLAN_TITLE} öffnen
        </EuiButton>
      }
    />
  );
}

/** The link of a row of the tree: the element that gets the focus after the details close (PG-12). */
function findRowLink(id: string): HTMLElement | null {
  const href = kontenplanHash(id);
  return [...document.querySelectorAll<HTMLElement>('[role="treegrid"] a[href]')].find((link) => (link.getAttribute('href') ?? '').split('?')[0] === href) ?? null;
}

export function KontenplanPage({ subPath }: KontenplanPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const [showClosed, setShowClosed] = useState(false);
  const [treeQuery, changeTreeQuery] = useHashParam(TREE_SEARCH_PARAM);

  // The export writes one book with each entry of all years. The newest book is the book.
  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  // D13: the sums of the categories are the sums of the running year.
  const tree = useMemo(
    () => (book ? accountTree({ accounts: book.accounts, entries: book.entries, categories: book.categories, today: book.today }) : []),
    [book],
  );
  const stats = useMemo(() => (book ? accountStats(tree, book.entries) : new Map<string, AccountStats>()), [book, tree]);
  const openId = selectedIdOf(subPath);
  const found = openId === undefined ? undefined : findNode(tree, openId);
  // D14, D15: the address of a group shows the page without details.
  const open = found && !found.isGroup ? found : undefined;
  // An open closed account shows without the switch. The search finds it only with the switch.
  const keptId = treeQuery.trim() === '' ? open?.id : undefined;
  const shown = useMemo(() => shownTree(tree, showClosed, keptId), [tree, showClosed, keptId]);
  const rows = useMemo(() => treeRows(shown, stats), [shown, stats]);

  // Closing the details keeps the search text of the tree (D15).
  const close = useCallback(() => {
    window.location.hash = rowHash(undefined, treeQuery);
  }, [treeQuery]);

  const header = (
    <EuiPageTemplate.Header
      pageTitle={KONTENPLAN_TITLE}
      description={KONTENPLAN_DESCRIPTION}
      rightSideItems={data?.isDemo ? [<EuiBadge key="badge">Testbuch</EuiBadge>] : []}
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
  if (book && openId !== undefined && !found) return <UnknownAccount />;
  if (book && tree.length === 0) {
    return (
      <>
        {header}
        <EuiPageTemplate.EmptyPrompt
          title={<h2>{NO_ACCOUNTS.title}</h2>}
          body={
            <p>
              {NO_ACCOUNTS.before}
              <EuiCode>{NO_ACCOUNTS.command}</EuiCode>
              {NO_ACCOUNTS.after}
            </p>
          }
        />
      </>
    );
  }

  return (
    <>
      {header}
      <EuiPageTemplate.Section>
        {data?.loadError && <LoadErrorBanner error={data.loadError} shownBy="der Kontenplan" />}
        <EuiSkeletonText lines={8} isLoading={data === null} contentAriaLabel="Konten">
          <>
            {hasClosed(tree) && (
              <>
                <EuiSwitch compressed label={SHOW_CLOSED} checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
                <EuiSpacer size="m" />
              </>
            )}
            <SearchTree
              rows={rows}
              columns={KONTENPLAN_COLUMNS}
              search={TREE_SEARCH}
              query={treeQuery}
              onQueryChange={changeTreeQuery}
              openItemId={open?.id}
              onCloseItem={close}
              texts={{ ...TREE_TEXTS, explanation: book ? explanationText(book.today) : undefined }}
              selectedId={open?.id}
              // D14: a group row opens no details.
              rowHref={(row) => (findNode(tree, row.id)?.isGroup ? undefined : rowHash(row.id, treeQuery))}
            />
          </>
        </EuiSkeletonText>
      </EuiPageTemplate.Section>
      {open && book && <AccountDetails node={open} book={book} onClose={close} returnFocusTo={() => findRowLink(open.id)} />}
    </>
  );
}
