// The numbers of the bookings of a row of the chart of accounts (spec #459, D13 and D14).
import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { isAccountOrBelow } from '../report/entries';
import type { BookAccount, Entry } from '../report/types';
import { bookingsOfNode, newestEntryYear, statsOfNode, statsOfTree } from './accountStats';
import { accountTree, entriesOfNode, findNode, type AccountNode } from './accountTree';

const account = (name: string, type: BookAccount['type'], close: string | null = null): BookAccount => ({
  account: name,
  type,
  open: '2024-01-01',
  close,
  balance: 0,
  units: [],
  monthEnds: [],
});

const entry = (id: string, date: string, type: Entry['type'], accounts: string[]): Entry => ({
  ...demoHousehold().entries[0],
  id,
  date,
  type,
  payee: '',
  text: id,
  postings: accounts.map((name, index) => ({ account: name, amount: type === 'transaction' ? (index === 0 ? 10 : -10) : undefined, currency: 'EUR' })),
});

const accounts = [
  account('Assets:Bank:Giro', 'assets'),
  account('Assets:Bank:Sparbuch', 'assets'),
  account('Assets:Bargeld', 'assets'),
  account('Liabilities:Kredit', 'liabilities'),
  account('Expenses:Wohnen:Miete', 'expenses'),
  account('Expenses:Auto', 'expenses'),
];

// The entries of a book are in the order of their dates.
const entries: Entry[] = [
  entry('open-giro', '2024-01-01', 'open', ['Assets:Bank:Giro']),
  entry('open-bargeld', '2024-01-01', 'open', ['Assets:Bargeld']),
  entry('b1', '2024-03-05', 'transaction', ['Expenses:Wohnen:Miete', 'Assets:Bank:Giro']),
  entry('b2', '2025-06-10', 'transaction', ['Assets:Bank:Sparbuch', 'Assets:Bank:Giro']),
  entry('b3', '2025-12-31', 'transaction', ['Expenses:Auto', 'Liabilities:Kredit']),
  entry('saldo', '2026-01-01', 'balance', ['Assets:Bank:Giro']),
  entry('b4', '2026-02-03', 'transaction', ['Expenses:Wohnen:Miete', 'Assets:Bank:Giro']),
  entry('notiz', '2026-04-01', 'note', ['Liabilities:Kredit']),
];

const today = '2026-05-15';
const tree = accountTree({ accounts, entries, today });
const node = (id: string): AccountNode => findNode(tree, id)!;

describe('bookingsOfNode', () => {
  it('gives the bookings of an account, the newest first, without the entries of other types', () => {
    expect(bookingsOfNode(entries, node('Assets:Bank:Giro')).map((item) => item.id)).toEqual(['b4', 'b2', 'b1']);
    expect(bookingsOfNode(entries, node('Liabilities:Kredit')).map((item) => item.id)).toEqual(['b3']);
  });

  it('gives the bookings of each account below a parent, and counts a booking between two of them one time', () => {
    // "b2" has a posting on "Giro" and a posting on "Sparbuch": it is one booking of "Bank".
    expect(bookingsOfNode(entries, node('Assets:Bank')).map((item) => item.id)).toEqual(['b4', 'b2', 'b1']);
    expect(bookingsOfNode(entries, node('Expenses')).map((item) => item.id)).toEqual(['b4', 'b3', 'b1']);
  });

  it('gives the bookings of the two groups', () => {
    expect(bookingsOfNode(entries, node('Konten')).map((item) => item.id)).toEqual(['b4', 'b3', 'b2', 'b1']);
    expect(bookingsOfNode(entries, node('Kategorien')).map((item) => item.id)).toEqual(['b4', 'b3', 'b1']);
  });

  it('gives no booking for an account with only an `open` entry', () => {
    expect(bookingsOfNode(entries, node('Assets:Bargeld'))).toEqual([]);
  });
});

describe('statsOfNode and statsOfTree', () => {
  it('counts the bookings of all years and gives the dates of the oldest and of the newest one', () => {
    expect(statsOfNode(entries, node('Assets:Bank:Giro'))).toEqual({ count: 3, first: '2024-03-05', last: '2026-02-03' });
    expect(statsOfNode(entries, node('Assets:Bank:Sparbuch'))).toEqual({ count: 1, first: '2025-06-10', last: '2025-06-10' });
    expect(statsOfNode(entries, node('Expenses:Wohnen'))).toEqual({ count: 2, first: '2024-03-05', last: '2026-02-03' });
    // The balance check of 2026 and the note of 2026 are not bookings.
    expect(statsOfNode(entries, node('Liabilities:Kredit'))).toEqual({ count: 1, first: '2025-12-31', last: '2025-12-31' });
  });

  it('gives 0 and no date for a row without a booking', () => {
    expect(statsOfNode(entries, node('Assets:Bargeld'))).toEqual({ count: 0, first: null, last: null });
  });

  it('has the numbers of each row of the tree, by the id of the row', () => {
    const stats = statsOfTree(tree, entries);
    const ids = (nodes: readonly AccountNode[]): string[] => nodes.flatMap((item) => [item.id, ...ids(item.children)]);
    expect([...stats.keys()].sort()).toEqual(ids(tree).sort());
    expect(stats.get('Konten')).toEqual({ count: 4, first: '2024-03-05', last: '2026-02-03' });
    expect(stats.get('Assets:Bank')).toEqual(statsOfNode(entries, node('Assets:Bank')));
    expect(stats.get('Expenses:Auto')).toEqual({ count: 1, first: '2025-12-31', last: '2025-12-31' });
    expect(statsOfTree([], entries).size).toBe(0);
  });

  it('agrees with a count over the entries of the demo book, for each account and category', () => {
    const demo = demoHousehold();
    const demoTree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });
    const stats = statsOfTree(demoTree, demo.entries);
    for (const item of demo.accounts) {
      const bookings = demo.entries.filter((one) => one.type === 'transaction' && one.postings.some((posting) => isAccountOrBelow(posting.account, item.account)));
      expect(stats.get(item.account), item.account).toEqual({
        count: bookings.length,
        first: bookings[0]?.date ?? null,
        last: bookings[bookings.length - 1]?.date ?? null,
      });
    }
  });
});

describe('newestEntryYear', () => {
  it('gives the year of the newest entry of each type', () => {
    // The note of 2026 is the newest entry of "Kredit". Its newest booking is of 2025.
    expect(newestEntryYear(entriesOfNode(entries, node('Liabilities:Kredit')))).toBe('2026');
    expect(newestEntryYear(entriesOfNode(entries, node('Expenses:Auto')))).toBe('2025');
    expect(newestEntryYear(entriesOfNode(entries, node('Assets:Bank')))).toBe('2026');
    // An `open` entry is an entry.
    expect(newestEntryYear(entriesOfNode(entries, node('Assets:Bargeld')))).toBe('2024');
    expect(newestEntryYear(entriesOfNode(entries, node('Assets:Bank:Sparbuch')))).toBe('2025');
  });

  it('gives `undefined` for a row without an entry', () => {
    expect(newestEntryYear(entriesOfNode([], node('Assets:Bank:Giro')))).toBeUndefined();
    expect(newestEntryYear(entriesOfNode(entries.filter((item) => item.type !== 'transaction'), node('Expenses:Auto')))).toBeUndefined();
  });
});
