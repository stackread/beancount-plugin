import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { accountTree, entriesOfNode, findNode } from './accountTree';
import {
  IST_HASH,
  SELECTION_ID,
  accountInHash,
  accountOptions,
  accountsOfHash,
  accountsOfParam,
  queryOf,
  selectedNodes,
  selectionKind,
  selectionName,
  selectionNode,
  selectionNoun,
  toggleAccount,
  withAccounts,
} from './accountSelection';

const demo = demoHousehold();
const tree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });
const node = (id: string) => findNode(tree, id)!;

describe('the parameter `konto` (spec #459, D7)', () => {
  it('reads the names, without an empty part and without a name twice', () => {
    expect(accountsOfParam('Assets:Bank:Giro,Expenses:Wohnen')).toEqual(['Assets:Bank:Giro', 'Expenses:Wohnen']);
    expect(accountsOfParam('Assets:Bank:Giro,,Assets:Bank:Giro, ')).toEqual(['Assets:Bank:Giro']);
    expect(accountsOfParam('')).toEqual([]);
  });

  it('reads the accounts of the hash', () => {
    expect(accountsOfHash('?konto=Assets:Bank:Giro,Expenses:Wohnen&q=miete')).toEqual(['Assets:Bank:Giro', 'Expenses:Wohnen']);
    expect(accountsOfHash('?konto=Assets%3ABank%3AGiro')).toEqual(['Assets:Bank:Giro']);
    expect(accountsOfHash('?q=miete')).toEqual([]);
    expect(accountsOfHash(undefined)).toEqual([]);
  });

  it('reads the query of the rest of a hash', () => {
    expect(queryOf('?von=2026-07&bis=2026-12')).toBe('?von=2026-07&bis=2026-12');
    expect(queryOf('Assets:Bank:Giro?q=miete')).toBe('?q=miete');
    expect(queryOf('Assets:Bank:Giro')).toBe('');
    expect(queryOf(undefined)).toBe('');
  });

  it('writes the accounts as the last parameter, readable, and keeps each other parameter', () => {
    expect(IST_HASH).toBe('#konten/ist');
    expect(withAccounts(IST_HASH, ['Assets:Bank:Giro'])).toBe('#konten/ist?konto=Assets:Bank:Giro');
    expect(withAccounts('#konten/ist?von=2026-07&bis=2026-12&q=miete', ['Assets:Bank:Giro', 'Expenses:Wohnen'])).toBe(
      '#konten/ist?von=2026-07&bis=2026-12&q=miete&konto=Assets:Bank:Giro,Expenses:Wohnen',
    );
    expect(withAccounts('#konten/ist?konto=Assets:Depot&q=miete', [])).toBe('#konten/ist?q=miete');
    expect(withAccounts(IST_HASH, [])).toBe('#konten/ist');
  });

  it('keeps the colons of an account in an address and encodes each other special character', () => {
    expect(accountInHash('Assets:Bank:Giro')).toBe('Assets:Bank:Giro');
    expect(accountInHash('Expenses:Essen & Trinken')).toBe('Expenses:Essen%20%26%20Trinken');
  });

  it('ignores a name that the book does not have', () => {
    expect(selectedNodes(tree, ['Assets:Bank:Giro', 'Assets:Nichts', '<script>']).map((row) => row.id)).toEqual(['Assets:Bank:Giro']);
  });

  it('ignores a row below another selected row, in each order: a selected parent includes it (D6)', () => {
    expect(selectedNodes(tree, ['Assets:Bank', 'Assets:Bank:Giro']).map((row) => row.id)).toEqual(['Assets:Bank']);
    expect(selectedNodes(tree, ['Assets:Bank:Giro', 'Assets:Depot', 'Assets:Bank']).map((row) => row.id)).toEqual(['Assets:Depot', 'Assets:Bank']);
    expect(selectedNodes(tree, ['Expenses:Wohnen:Miete', 'Expenses', 'Assets:Bank:Giro']).map((row) => row.id)).toEqual(['Expenses', 'Assets:Bank:Giro']);
    // Two rows below the same parent stay.
    expect(selectedNodes(tree, ['Assets:Bank:Giro', 'Assets:Sparkonto']).map((row) => row.id)).toEqual(['Assets:Bank:Giro', 'Assets:Sparkonto']);
  });

  it('ignores the names of the two groups', () => {
    expect(selectedNodes(tree, ['Konten', 'Kategorien', 'Assets:Depot']).map((row) => row.id)).toEqual(['Assets:Depot']);
  });
});

describe('a click on a row of the filter (D6)', () => {
  it('adds a row and removes a selected row', () => {
    expect(toggleAccount(tree, [], 'Assets:Depot')).toEqual(['Assets:Depot']);
    expect(toggleAccount(tree, ['Assets:Depot', 'Assets:Bank:Giro'], 'Assets:Depot')).toEqual(['Assets:Bank:Giro']);
  });

  it('removes the selected rows below a new parent', () => {
    expect(toggleAccount(tree, ['Assets:Bank:Giro', 'Assets:Depot'], 'Assets:Bank')).toEqual(['Assets:Depot', 'Assets:Bank']);
  });

  it('removes the selected parent above a new row', () => {
    expect(toggleAccount(tree, ['Assets:Bank', 'Assets:Depot'], 'Assets:Bank:Giro')).toEqual(['Assets:Depot', 'Assets:Bank:Giro']);
  });

  it('does nothing for a name that the book does not have', () => {
    expect(toggleAccount(tree, ['Assets:Depot'], 'Assets:Nichts')).toEqual(['Assets:Depot']);
  });
});

describe('the row that stands for a selection (D9, D10)', () => {
  it('is nothing without a row and the row itself for one row', () => {
    expect(selectionNode([])).toBeUndefined();
    expect(selectionNode([node('Assets:Bank:Giro')])).toBe(node('Assets:Bank:Giro'));
  });

  it('is a group of the selected rows for more rows, with the entries of each row', () => {
    const rows = [node('Assets:Bank:Giro'), node('Assets:Sparkonto')];
    const group = selectionNode(rows)!;
    expect(group.id).toBe(SELECTION_ID);
    expect(group.isGroup).toBe(true);
    expect(group.isCategory).toBe(false);
    expect(group.amount).toBeNull();
    expect(group.children).toEqual(rows);
    const ids = new Set([...entriesOfNode(demo.entries, rows[0]), ...entriesOfNode(demo.entries, rows[1])].map((entry) => entry.id));
    expect(new Set(entriesOfNode(demo.entries, group).map((entry) => entry.id))).toEqual(ids);
  });

  it('tells the kind and the name of a selection (D8)', () => {
    const accounts = [node('Assets:Bank:Giro'), node('Assets:Sparkonto')];
    const categories = [node('Expenses:Wohnen'), node('Expenses:Auto')];
    expect(selectionKind([])).toBe('none');
    expect(selectionKind(accounts)).toBe('accounts');
    expect(selectionKind(categories)).toBe('categories');
    expect(selectionKind([accounts[0], categories[0]])).toBe('mixed');
    expect(selectionName(accounts)).toBe('2 Konten');
    expect(selectionName(categories)).toBe('2 Kategorien');
    expect(selectionName([...accounts, categories[0]])).toBe('3 Konten und Kategorien');
    expect(selectionNoun(accounts)).toBe('Konten');
    expect(selectionNoun(categories)).toBe('Kategorien');
    expect(selectionNoun([accounts[0], categories[0]])).toBe('Konten und Kategorien');
    expect(selectionNode(categories)!.isCategory).toBe(true);
    expect(selectionNode([accounts[0], categories[0]])!.isCategory).toBe(false);
  });
});

describe('the rows of the list of the filter (D5)', () => {
  const options = accountOptions(tree);

  it('has a label for each group and the path of each row below it, in the order of the tree', () => {
    expect(options[0]).toEqual({ label: 'Konten' });
    const labels = options.map((option) => option.label);
    expect(labels).toContain('Bank › Giro');
    expect(labels).toContain('Kategorien');
    expect(labels.indexOf('Bank')).toBeLessThan(labels.indexOf('Bank › Giro'));
    expect(labels.indexOf('Konten')).toBeLessThan(labels.indexOf('Kategorien'));
    expect(options.find((option) => option.label === 'Bank › Giro')?.node?.id).toBe('Assets:Bank:Giro');
  });

  it('has each closed account, also without a balance', () => {
    const closed = options.filter((option) => option.node?.closed);
    expect(closed.length).toBeGreaterThan(0);
  });

  it('has no row for a group', () => {
    expect(options.every((option) => option.node === undefined || !option.node.isGroup)).toBe(true);
    // A group is a label without a row.
    expect(options.filter((option) => option.node === undefined).map((option) => option.label)).toEqual(['Konten', 'Kategorien']);
  });
});
