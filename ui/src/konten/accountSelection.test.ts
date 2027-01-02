import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { accountTree, entriesOfNode, findNode } from './accountTree';
import {
  SELECTION_ID,
  accountOptions,
  accountsOfParam,
  accountsParam,
  selectedNodes,
  selectionKind,
  selectionName,
  selectionNode,
  toggleAccount,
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

  it('writes the names with a comma, and nothing for an empty selection', () => {
    expect(accountsParam(['Assets:Bank:Giro', 'Expenses:Wohnen'])).toBe('Assets:Bank:Giro,Expenses:Wohnen');
    expect(accountsParam([])).toBe('');
  });

  it('ignores a name that the book does not have', () => {
    expect(selectedNodes(tree, ['Assets:Bank:Giro', 'Assets:Nichts', '<script>']).map((row) => row.id)).toEqual(['Assets:Bank:Giro']);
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
    expect(selectionNode(categories)!.isCategory).toBe(true);
    expect(selectionNode([accounts[0], categories[0]])!.isCategory).toBe(false);
  });
});

describe('the rows of the list of the filter (D5)', () => {
  const options = accountOptions(tree);

  it('has a label for each group and the path of each row below it, in the order of the tree', () => {
    expect(options[0]).toEqual({ label: 'Konten', isGroupLabel: true });
    const labels = options.map((option) => option.label);
    expect(labels).toContain('Bank › Giro');
    expect(labels).toContain('Kategorien');
    expect(labels.indexOf('Bank')).toBeLessThan(labels.indexOf('Bank › Giro'));
    expect(labels.indexOf('Konten')).toBeLessThan(labels.indexOf('Kategorien'));
    expect(options.find((option) => option.label === 'Bank › Giro')?.id).toBe('Assets:Bank:Giro');
  });

  it('has each closed account, also without a balance', () => {
    const closed = options.filter((option) => option.node?.closed);
    expect(closed.length).toBeGreaterThan(0);
  });

  it('has no row for a group', () => {
    expect(options.filter((option) => !option.isGroupLabel).every((option) => option.id !== 'Konten' && option.id !== 'Kategorien')).toBe(true);
  });
});
