// The numbers of the bookings of each row of the chart of accounts (spec #459, D13 and D14): how
// many bookings a row has, and the dates of the oldest and the newest one. Pure functions from the
// entries of the book. No EUI component (IM-1): KontenplanPage.tsx and AccountDetails.tsx use them.
// A booking is an entry of the type `transaction` (glossary: "Buchung"). The numbers count all
// years. The tool `report_book` does not change: the page already has each entry.
import type { Entry } from '../report/types';
import { entriesOfNode, type AccountNode } from './accountTree';

/** The bookings of one row and of the rows below it. */
export interface AccountStats {
  /** The number of bookings in all years. */
  count: number;
  /** The ISO date of the oldest booking, or `null` without a booking. */
  first: string | null;
  /** The ISO date of the newest booking, or `null` without a booking. */
  last: string | null;
}

/** The bookings of a row and of the rows below it, the newest first. */
export function bookingsOfNode(entries: readonly Entry[], node: AccountNode): Entry[] {
  // The entries of a book are in the order of their dates.
  return entriesOfNode(entries, node)
    .filter((entry) => entry.type === 'transaction')
    .reverse();
}

export function statsOfNode(entries: readonly Entry[], node: AccountNode): AccountStats {
  const bookings = bookingsOfNode(entries, node);
  return {
    count: bookings.length,
    first: bookings.length > 0 ? bookings[bookings.length - 1].date : null,
    last: bookings.length > 0 ? bookings[0].date : null,
  };
}

/** The numbers of each row of the tree, by the id of the row. */
export function accountStats(tree: readonly AccountNode[], entries: readonly Entry[], stats = new Map<string, AccountStats>()): Map<string, AccountStats> {
  for (const node of tree) {
    stats.set(node.id, statsOfNode(entries, node));
    accountStats(node.children, entries, stats);
  }
  return stats;
}

/** The year of the newest entry of a row, of each type, or `undefined` without an entry. */
export function newestEntryYear(entries: readonly Entry[], node: AccountNode): string | undefined {
  const own = entriesOfNode(entries, node);
  return own.length > 0 ? own[own.length - 1].date.slice(0, 4) : undefined;
}
