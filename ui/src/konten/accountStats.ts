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

/** The numbers of each row of the tree and of each row below it, by the id of the row. */
export function statsOfTree(tree: readonly AccountNode[], entries: readonly Entry[]): Map<string, AccountStats> {
  const stats = new Map<string, AccountStats>();
  const add = (nodes: readonly AccountNode[]) => {
    for (const node of nodes) {
      stats.set(node.id, statsOfNode(entries, node));
      add(node.children);
    }
  };
  add(tree);
  return stats;
}

/**
 * The year of the newest entry of a list of entries, of each type, or `undefined` for an empty
 * list. Give the entries of a row (`entriesOfNode()`) or of a book: they are in the order of
 * their dates.
 */
export function newestEntryYear(entries: readonly Entry[]): string | undefined {
  return entries.length > 0 ? entries[entries.length - 1].date.slice(0, 4) : undefined;
}
