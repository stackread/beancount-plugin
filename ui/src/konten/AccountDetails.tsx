// The details of one account or category of the page "Kontenplan" in DetailFlyout (PT-8, spec #459,
// D14): the facts of the row, its last bookings as a sub-table, and one action that opens the page
// "Ist" with the row as the account filter. A booking of the sub-table is text: a flyout opens no
// second flyout (the child flyouts of EUI are beta).
// EUI pages (read January 2027, CR-15, IM-1): the pages of DetailFlyout.tsx; components/tables/basic/
// (EuiBasicTable with `tableCaption`, `compressed`, `responsiveBreakpoint={false}`; a column with
// `align: 'right'` and `truncateText`), components/display/text/.
// Rules: PT-8 (the list stays visible), TB-13 (a sub-table in a flyout has no toolbar), PG-4 to
// PG-7 (amounts and dates right or whole, tabular numerals), PG-24, BU-5 (4 key facts at maximum),
// F-1 to F-3, F-8, F-12 and F-13 (amounts, dates and names through src/format.ts), CR-2 and A-4
// (the action has a verb and a noun), PG-11 (the status "Geschlossen" has a text), V-11 (glossary:
// "Buchung", "Kategorie", "Konto").
import { EuiBasicTable, EuiText, type EuiBasicTableColumn } from '@elastic/eui';
import { DetailFlyout, type DetailFact, type DetailFlyoutProps } from '../detail/DetailFlyout';
import { formatAmount, formatCount, formatDate } from '../format';
import type { Book } from '../report/types';
import { ACCOUNT_TOKEN } from '../tree/accountToken';
import { bookingsOfNode, newestEntryYear } from './accountStats';
import { amountInNode, type AccountNode } from './accountTree';
import { rowDescription } from './entryList';
import { IST_HASH, withAccounts } from './IstPage';

/** The number of bookings in the flyout (D14). */
export const LAST_BOOKINGS = 10;
/** The action in the header of the flyout (D14, CR-2). */
export const SHOW_ALL_ENTRIES = 'Alle Einträge anzeigen';
/** The date that the plugin writes for an account that it opens: it tells the end user nothing (D13). */
export const PLACEHOLDER_OPEN_DATE = '1970-01-01';
export const NO_BOOKINGS = 'Dieses Konto hat keine Buchung.';
export const NO_BOOKINGS_CATEGORY = 'Diese Kategorie hat keine Buchung.';

/**
 * The address of the page "Ist" for a row (D14): the row as the account filter. The period is the
 * calendar year of the newest entry of the row, when that year is not the running year. Else the
 * address has no period: "Ist" shows "Dieses Jahr".
 */
export function entriesHash(id: string, newestYear: string | undefined, today: string): string {
  const base = newestYear === undefined || newestYear === today.slice(0, 4) ? IST_HASH : `${IST_HASH}?von=${newestYear}-01&bis=${newestYear}-12`;
  return withAccounts(base, [id]);
}

/** The title of the section of the bookings: "Die letzten 10 von 358 Buchungen", "3 Buchungen", "1 Buchung". */
export function bookingsTitle(count: number): string {
  if (count > LAST_BOOKINGS) return `Die letzten ${formatCount(LAST_BOOKINGS)} von ${formatCount(count)} Buchungen`;
  return count === 1 ? '1 Buchung' : `${formatCount(count)} Buchungen`;
}

interface BookingRow {
  id: string;
  date: string;
  description: string;
  /** The formatted amount in this row, or "" for a booking without an amount in euro (PG-23). */
  amount: string;
}

const number = (value: string) => <span className="eui-textNumber eui-textNoWrap">{value}</span>;

const BOOKING_COLUMNS: Array<EuiBasicTableColumn<BookingRow>> = [
  { field: 'date', name: 'Datum', width: '7em', render: number },
  { field: 'description', name: 'Beschreibung', truncateText: { lines: 2 } },
  { field: 'amount', name: 'Betrag', align: 'right', width: '8em', render: number },
];

export interface AccountDetailsProps {
  /** The row of the tree. Not one of the two groups. */
  node: AccountNode;
  book: Book;
  onClose: DetailFlyoutProps['onClose'];
  returnFocusTo?: DetailFlyoutProps['returnFocusTo'];
}

export function AccountDetails({ node, book, onClose, returnFocusTo }: AccountDetailsProps) {
  const account = book.accounts.find((item) => item.account === node.id);
  const bookings = bookingsOfNode(book.entries, node);
  const amount = node.amount === null ? null : number(formatAmount(node.amount));
  const rows: BookingRow[] = bookings.slice(0, LAST_BOOKINGS).map((entry) => {
    const value = amountInNode(entry, node);
    return {
      id: entry.id,
      date: formatDate(entry.date),
      description: rowDescription(entry),
      amount: value === null || value === undefined ? '' : formatAmount(value),
    };
  });
  const first = bookings.length > 0 ? bookings[bookings.length - 1].date : undefined;
  const fields: DetailFact[] = [
    { title: 'Name im Haushaltsbuch', description: node.id },
    ...(node.tokenType ? [{ title: 'Art', description: ACCOUNT_TOKEN[node.tokenType].label }] : []),
    ...(first ? [{ title: 'Erste Buchung', description: number(formatDate(first)) }] : []),
    ...(account && account.open !== PLACEHOLDER_OPEN_DATE ? [{ title: 'Eröffnet', description: number(formatDate(account.open)) }] : []),
    ...(account?.close ? [{ title: 'Geschlossen', description: number(formatDate(account.close)) }] : []),
  ];
  return (
    <DetailFlyout
      itemId={node.id}
      title={node.name}
      subtitle={node.isCategory ? 'Kategorie' : 'Konto'}
      headerActions={[{ label: SHOW_ALL_ENTRIES, href: entriesHash(node.id, newestEntryYear(book.entries, node), book.today) }]}
      overview={{
        status: node.closed ? { label: 'Geschlossen', severity: 'unknown' } : undefined,
        keyFacts: [
          ...(amount ? [{ title: node.isCategory ? 'Summe dieses Jahr' : 'Saldo', description: amount }] : []),
          { title: 'Buchungen', description: number(formatCount(bookings.length)) },
          { title: 'Letzte Buchung', description: bookings.length > 0 ? number(formatDate(bookings[0].date)) : 'Keine' },
        ],
        fields: { title: 'Felder', items: fields },
        related: {
          title: 'Buchungen',
          sections: [
            {
              id: `${node.id}-buchungen`,
              title: bookingsTitle(bookings.length),
              initialIsOpen: true,
              content:
                rows.length === 0 ? (
                  <EuiText size="s">
                    <p>{node.isCategory ? NO_BOOKINGS_CATEGORY : NO_BOOKINGS}</p>
                  </EuiText>
                ) : (
                  <EuiBasicTable /* ui-standard-ignore: TB-13 sub-table: the last bookings of one account in the detail flyout */
                    tableCaption={`Letzte Buchungen von ${node.name}`}
                    items={rows}
                    itemId="id"
                    columns={BOOKING_COLUMNS}
                    compressed
                    responsiveBreakpoint={false}
                  />
                ),
            },
          ],
        },
      }}
      onClose={onClose}
      returnFocusTo={returnFocusTo}
    />
  );
}
