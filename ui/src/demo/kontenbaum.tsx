// Demo data of the catalog page "Baumtabelle": a tree of accounts and categories for TreeTable
// (PT-17). 2 groups, 3 levels and more, one closed account, 2 accounts in units and each of the
// 4 account types. "Depot" has 2 positions, and "Fremdwährungskonto" is a long name of one word
// (spec #452). The names and the amounts are invented: no real book data (AGENTS.md).
import { formatUnits } from '../format';
import { AccountToken, type AccountType } from '../tree/accountToken';
import type { TreeTableRow } from '../tree/TreeTable';

/** One demo account. A child has the type of its parent. */
export interface DemoAccount {
  id: string;
  /** The short name (F-12). */
  name: string;
  type?: AccountType;
  /** The balance or the sum in euro. A parent has the sum of the accounts below it. */
  amount?: number;
  /** The units of an account that are not in euro, one entry for each position (F-6). */
  units?: Array<{ number: number; code: string }>;
  closed?: boolean;
  children?: DemoAccount[];
}

export const demoAccountGroups: DemoAccount[] = [
  {
    id: 'konten',
    name: 'Konten',
    amount: 14675.7,
    children: [
      {
        id: 'bank',
        name: 'Bank',
        type: 'asset',
        amount: 13420,
        children: [
          { id: 'fremdwaehrungskonto', name: 'Fremdwährungskonto', amount: 920, units: [{ number: 1000, code: 'USD' }] },
          { id: 'girokonto', name: 'Girokonto', amount: 4100 },
          { id: 'sparkonto', name: 'Sparkonto', amount: 8400 },
          { id: 'altes-sparbuch', name: 'Altes Sparbuch', amount: 0, closed: true },
        ],
      },
      { id: 'bargeld', name: 'Bargeld', type: 'asset', amount: 85.5 },
      { id: 'depot', name: 'Depot', type: 'asset', amount: 1482.6, units: [{ number: 3.5, code: 'AKTIEA' }, { number: 12, code: 'FONDS' }] },
      { id: 'kreditkarte', name: 'Kreditkarte', type: 'liability', amount: -312.4 },
    ],
  },
  {
    id: 'kategorien',
    name: 'Kategorien',
    // No sum: it would add income and expenses (spec #133, Q19).
    children: [
      {
        id: 'einnahmen',
        name: 'Einnahmen',
        type: 'income',
        amount: 38400,
        children: [{ id: 'gehalt', name: 'Gehalt', amount: 38400 }],
      },
      {
        id: 'ausgaben',
        name: 'Ausgaben',
        type: 'expense',
        amount: 23330.56,
        children: [
          {
            id: 'wohnen',
            name: 'Wohnen',
            amount: 15480,
            children: [
              { id: 'miete', name: 'Miete', amount: 13800 },
              { id: 'energie', name: 'Energie', amount: 1680 },
            ],
          },
          { id: 'lebensmittel', name: 'Lebensmittel', amount: 5612.36 },
          { id: 'freizeit', name: 'Freizeit', amount: 2238.2 },
        ],
      },
    ],
  },
];

/** The rows of TreeTable for the demo accounts: the token of the type, the badge and the units. */
export function demoAccountRows(accounts: DemoAccount[] = demoAccountGroups, parentType?: AccountType): TreeTableRow[] {
  return accounts.map((account) => {
    const type = account.type ?? parentType;
    return {
      id: account.id,
      name: account.name,
      amount: account.amount,
      amountNotes: account.units?.map((unit) => formatUnits(unit.number, unit.code)),
      token: type ? <AccountToken type={type} inUnits={account.units !== undefined} closed={account.closed} /> : undefined,
      badge: account.closed ? 'Geschlossen' : undefined,
      children: account.children ? demoAccountRows(account.children, type) : undefined,
    };
  });
}

/** The count of the accounts and categories: each row below the two groups. */
export function countDemoAccounts(accounts: DemoAccount[] = demoAccountGroups, isGroup = true): number {
  return accounts.reduce((count, account) => count + (isGroup ? 0 : 1) + countDemoAccounts(account.children ?? [], false), 0);
}
