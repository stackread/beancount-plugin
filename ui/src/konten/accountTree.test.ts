import { describe, expect, it } from 'vitest';
import type { BookAccount, Entry } from '../report/types';
import {
  ACCOUNTS_GROUP,
  CATEGORIES_GROUP,
  accountTree,
  amountInNode,
  balanceAtMonthEnd,
  categoryMonthAmount,
  entriesOfNode,
  findNode,
  hasClosed,
  lastDayOfMonth,
  calendarYear,
  runningYear,
  shownTree,
  type AccountNode,
} from './accountTree';
import { treeSearchItems } from '../tree/treeSearch';

const account = (name: string, type: BookAccount['type'], balance: number | null, change: Partial<BookAccount> = {}): BookAccount => ({
  account: name,
  type,
  open: '2025-01-01',
  close: null,
  balance,
  units: [],
  monthEnds: [],
  ...change,
});

const accounts: BookAccount[] = [
  account('Assets:Bank:Giro', 'assets', 4100),
  account('Assets:Bank:Sparbuch', 'assets', 0, { close: '2026-02-27' }),
  account('Assets:Depot', 'assets', 1482.6, { units: [{ amount: 12, currency: 'FONDS' }] }),
  account('Expenses:Wohnen:Miete', 'expenses', 99999),
  account('Expenses:Wohnen:Kueche', 'expenses', 0),
  account('Income:Gehalt', 'income', -99999),
  account('Liabilities:Kreditkarte', 'liabilities', -312.4),
];

let id = 0;
const transaction = (date: string, postings: Array<[string, number, string?]>): Entry => ({
  id: `t-${++id}`,
  date,
  type: 'transaction',
  flag: '*',
  payee: 'Test',
  text: '',
  postings: postings.map(([name, amount, currency = 'EUR']) => ({ account: name, amount, currency })),
});

const entries: Entry[] = [
  transaction('2025-12-01', [['Expenses:Wohnen:Miete', 1000], ['Assets:Bank:Giro', -1000]]),
  transaction('2026-01-01', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
  transaction('2026-02-01', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
  transaction('2026-03-01', [['Income:Gehalt', -3200], ['Assets:Bank:Giro', 3200]]),
  transaction('2026-03-02', [['Assets:Depot', 12, 'FONDS'], ['Assets:Bank:Giro', -1400]]),
  transaction('2026-03-03', [['Liabilities:Kreditkarte', 50], ['Assets:Bank:Giro', -50]]),
  // After the last booked day: not in the sum.
  transaction('2026-12-20', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
];

const tree = accountTree({ accounts, entries, today: '2026-12-07', categories: [{ account: 'Expenses:Wohnen:Kueche', label: 'Küche' } as never] });
const node = (nodeId: string) => findNode(tree, nodeId)!;
const names = (nodes: readonly AccountNode[]): unknown[] => nodes.map((item) => (item.children.length > 0 ? [item.name, names(item.children)] : item.name));

describe('accountTree', () => {
  it('builds the groups "Konten" and "Kategorien" from the account names, without the first level of the accounts (Q2)', () => {
    expect(names(tree)).toEqual([
      ['Konten', [['Bank', ['Giro', 'Sparbuch']], 'Depot', 'Kreditkarte']],
      ['Kategorien', [['Einnahmen', ['Gehalt']], ['Ausgaben', [['Wohnen', ['Küche', 'Miete']]]]]],
    ]);
  });

  it('gives "Konten" the sum of the balances and "Kategorien" no sum (Q19, PG-8)', () => {
    expect(node(ACCOUNTS_GROUP).amount).toBe(5270.2);
    expect(node(ACCOUNTS_GROUP).units).toEqual([{ amount: 12, currency: 'FONDS' }]);
    expect(node(CATEGORIES_GROUP).amount).toBeNull();
    expect(node('Assets:Bank').amount).toBe(4100);
    expect(node('Liabilities:Kreditkarte').amount).toBe(-312.4);
  });

  it('gives a category the sum of the running year up to the last booked day, positive (F-3)', () => {
    expect(node('Expenses:Wohnen:Miete').amount).toBe(2300);
    expect(node('Expenses').amount).toBe(2300);
    expect(node('Income').amount).toBe(3200);
    expect(node('Income').name).toBe('Einnahmen');
  });

  it('gives a parent no sum when an account below it has no price', () => {
    const noPrice = accountTree({ accounts: [account('Assets:Depot:Fonds', 'assets', null), account('Assets:Depot:Cash', 'assets', 10)], entries: [], today: '2026-12-07' });
    expect(findNode(noPrice, 'Assets:Depot')!.amount).toBeNull();
    expect(findNode(noPrice, ACCOUNTS_GROUP)!.amount).toBeNull();
    expect(findNode(noPrice, CATEGORIES_GROUP)).toBeUndefined();
  });

  it('has the token type and the state of each account', () => {
    expect(node('Assets:Bank:Giro').tokenType).toBe('asset');
    expect(node('Liabilities:Kreditkarte').tokenType).toBe('liability');
    expect(node('Income:Gehalt').tokenType).toBe('income');
    expect(node('Expenses:Wohnen').tokenType).toBe('expense');
    expect(node('Assets:Bank:Sparbuch').closed).toBe(true);
    expect(node('Assets:Bank').hasAccount).toBe(false);
    expect(hasClosed(tree)).toBe(true);
  });

  it('gives an empty book no group', () => {
    expect(accountTree({ accounts: [], entries: [], today: '2026-12-07' })).toEqual([]);
  });
});

describe('shownTree', () => {
  it('hides a closed account without a balance, and shows it with the filter (Q10)', () => {
    expect(findNode(shownTree(tree, false), 'Assets:Bank:Sparbuch')).toBeUndefined();
    expect(findNode(shownTree(tree, true), 'Assets:Bank:Sparbuch')).toBeDefined();
    expect(treeSearchItems(shownTree(tree, false))).toHaveLength(treeSearchItems(tree).length - 1);
  });

  it('shows a closed account with a balance, and the selected closed account', () => {
    const closedWithBalance = accountTree({ accounts: [account('Assets:Alt', 'assets', 5, { close: '2026-01-01' })], entries: [], today: '2026-12-07' });
    expect(findNode(shownTree(closedWithBalance, false), 'Assets:Alt')).toBeDefined();
    expect(findNode(shownTree(tree, false, 'Assets:Bank:Sparbuch'), 'Assets:Bank:Sparbuch')).toBeDefined();
  });

  it('hides a parent without an account when no row below it shows', () => {
    const onlyClosed = accountTree({ accounts: [account('Assets:Alt:Sparbuch', 'assets', 0, { close: '2026-01-01' })], entries: [], today: '2026-12-07' });
    expect(shownTree(onlyClosed, false)).toEqual([]);
  });

  it('counts each row below the groups (TB-2)', () => {
    expect(treeSearchItems(tree)).toHaveLength(11);
  });
});

describe('entries of a row', () => {
  it('has the entries of the row and of the rows below it', () => {
    expect(entriesOfNode(entries, node('Expenses:Wohnen'))).toHaveLength(4);
    expect(entriesOfNode(entries, node(CATEGORIES_GROUP))).toHaveLength(5);
    expect(entriesOfNode(entries, node('Liabilities:Kreditkarte'))).toHaveLength(1);
  });

  it('gives an account the change with the sign of the money, and a category a positive amount (F-3)', () => {
    const [, rent, , salary] = entries;
    expect(amountInNode(rent, node('Assets:Bank:Giro'))).toBe(-1150);
    expect(amountInNode(rent, node('Expenses:Wohnen'))).toBe(1150);
    expect(amountInNode(salary, node('Income'))).toBe(3200);
    expect(amountInNode(salary, node('Assets:Bank'))).toBe(3200);
    expect(amountInNode(rent, node(ACCOUNTS_GROUP))).toBeUndefined();
    // Only units that are not euro: no amount (F-6).
    expect(amountInNode(entries[4], node('Assets:Depot'))).toBeNull();
  });
});

describe('period (ticket #173)', () => {
  it('gives "Dieses Jahr" and the last day of a month', () => {
    expect(runningYear('2026-12-07')).toEqual({ from: '2026-01', to: '2026-12' });
    expect(calendarYear('2025')).toEqual({ from: '2025-01', to: '2025-12' });
    expect(lastDayOfMonth('2026-02')).toBe('2026-02-28');
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    expect(lastDayOfMonth('2026-12')).toBe('2026-12-31');
  });

  it('gives a category the sum of the period, and an account the balance of the last booked day (F-11)', () => {
    const spring = accountTree({ accounts, entries, today: '2026-12-07', period: { from: '2026-02', to: '2026-03' } });
    expect(findNode(spring, 'Expenses:Wohnen:Miete')!.amount).toBe(1150);
    expect(findNode(spring, 'Income')!.amount).toBe(3200);
    expect(findNode(spring, 'Assets:Bank:Giro')!.amount).toBe(4100);
    const last = accountTree({ accounts, entries, today: '2026-12-07', period: { from: '2025-12', to: '2025-12' } });
    expect(findNode(last, 'Expenses:Wohnen:Miete')!.amount).toBe(1000);
    expect(findNode(last, 'Income')!.amount).toBe(0);
  });

  it('gives an account the balance of each month end of the data, and 0 for a month before its first item (spec #456, D2)', () => {
    const ends = accountTree({
      accounts: [
        account('Assets:Bank:Giro', 'assets', 4100, {
          monthEnds: [
            { month: '2026-02', balance: 2350 },
            { month: '2026-03', balance: 4100 },
          ],
        }),
      ],
      entries: [],
      today: '2026-03-07',
    });
    const giro = findNode(ends, 'Assets:Bank:Giro')!;
    expect(balanceAtMonthEnd(giro, '2026-02')).toBe(2350);
    expect(balanceAtMonthEnd(giro, '2026-03')).toBe(4100);
    expect(balanceAtMonthEnd(giro, '2026-01')).toBe(0);
    expect(balanceAtMonthEnd(giro, '2025-12')).toBe(0);
  });

  it('reads the balance of a month from month ends in each order', () => {
    const monthEnds = [
      { month: '2026-02', balance: 5 },
      { month: '2026-01', balance: 3 },
    ];
    const unordered = accountTree({ accounts: [account('Assets:Bank:Giro', 'assets', 5, { monthEnds })], entries: [], today: '2026-02-07' });
    const giro = findNode(unordered, 'Assets:Bank:Giro')!;
    expect(balanceAtMonthEnd(giro, '2026-01')).toBe(3);
    expect(balanceAtMonthEnd(giro, '2026-02')).toBe(5);
    expect(balanceAtMonthEnd(giro, '2026-03')).toBe(5);
    expect(balanceAtMonthEnd(giro, '2025-12')).toBe(0);
    // A row that is not from `accountTree()` has its list as it is.
    expect(balanceAtMonthEnd({ ...giro, monthEnds }, '2026-01')).toBe(3);
  });

  it('gives a row with rows below it the sum of the month ends; one unknown month makes that month unknown (D4)', () => {
    const broker = accountTree({
      accounts: [
        // An account with rows below it: its own month ends count too.
        account('Assets:Broker', 'assets', 10, { monthEnds: [{ month: '2026-03', balance: 10 }] }),
        account('Assets:Broker:Verrechnungskonto', 'assets', 500.1, {
          monthEnds: [
            { month: '2026-01', balance: 900.1 },
            { month: '2026-02', balance: 700.1 },
            { month: '2026-03', balance: 500.1 },
          ],
        }),
        // The first posting is in Februar. Februar has no price.
        account('Assets:Broker:Wertpapiere', 'assets', 450.2, {
          units: [{ amount: 4, currency: 'ETF' }],
          monthEnds: [
            { month: '2026-02', balance: null },
            { month: '2026-03', balance: 450.2 },
          ],
        }),
        account('Liabilities:Kreditkarte', 'liabilities', -300, { monthEnds: [{ month: '2026-03', balance: -300 }] }),
        account('Expenses:Miete', 'expenses', 0),
      ],
      entries: [],
      today: '2026-03-07',
    });
    const group = findNode(broker, 'Assets:Broker')!;
    expect(group.monthEnds).toEqual([
      { month: '2026-01', balance: 900.1 },
      { month: '2026-02', balance: null },
      { month: '2026-03', balance: 960.3 },
    ]);
    // The last month end of a row is its "Saldo".
    expect(balanceAtMonthEnd(group, '2026-03')).toBe(group.amount);
    const all = findNode(broker, ACCOUNTS_GROUP)!;
    expect([1, 2, 3].map((month) => balanceAtMonthEnd(all, `2026-0${month}`))).toEqual([900.1, null, 660.3]);
    expect(balanceAtMonthEnd(all, '2026-03')).toBe(all.amount);
    expect(findNode(broker, 'Expenses:Miete')!.monthEnds).toEqual([]);
    expect(findNode(broker, CATEGORIES_GROUP)!.monthEnds).toEqual([]);
  });

  it('gives a category the amount of each month, positive, up to the last booked day (F-3)', () => {
    expect(categoryMonthAmount(node('Expenses:Wohnen'), entries, '2026-12-07', '2026-01')).toBe(1150);
    expect(categoryMonthAmount(node('Income'), entries, '2026-12-07', '2026-03')).toBe(3200);
    expect(categoryMonthAmount(node('Expenses:Wohnen'), entries, '2026-12-07', '2026-12')).toBe(0);
  });
});
