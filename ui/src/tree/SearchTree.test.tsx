// The tree with the search toolbar (PT-17, TB-13, spec #451, ticket #687).
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NBSP } from '../format';
import { renderWithEui } from '../test/renderWithEui';
import { SearchTree, type SearchTreeProps } from './SearchTree';
import type { TreeTableRow } from './TreeTable';

const rows: TreeTableRow[] = [
  {
    id: 'konten',
    name: 'Konten',
    amount: 16600,
    children: [
      {
        id: 'bank',
        name: 'Bank',
        amount: 12500,
        children: [
          { id: 'giro', name: 'Girokonto', amount: 4100 },
          { id: 'spar', name: 'Sparkonto', amount: 8400 },
        ],
      },
      { id: 'depot', name: 'Depot', amount: 4100 },
    ],
  },
  { id: 'kategorien', name: 'Kategorien', children: [{ id: 'miete', name: 'Miete', amount: 13800 }] },
];

const props: SearchTreeProps = {
  rows,
  texts: {
    label: 'Kontenplan',
    nameColumn: 'Konto',
    amountColumn: 'Saldo',
    collapse: (name) => `${name} zuklappen`,
    expand: (name) => `${name} aufklappen`,
    empty: { title: 'Noch keine Konten', body: 'Lege im Chat ein Konto an.' },
  },
  search: {
    texts: { singular: 'Konto oder Kategorie', plural: 'Konten und Kategorien', searchPlaceholder: 'Konten durchsuchen' },
    noResults: { title: 'Kein Konto gefunden', body: 'Die Suche lässt kein Konto übrig.' },
  },
};

const renderTree = (change: Partial<SearchTreeProps> = {}) => renderWithEui(<SearchTree {...props} {...change} />);
const field = () => screen.getByRole('combobox', { name: 'Konten durchsuchen' });
const names = () =>
  within(screen.getByRole('treegrid'))
    .getAllByRole('rowheader')
    .map((cell) => cell.querySelector('[data-tree-name]')!.textContent);
const amount = (name: string) => screen.getByRole('rowheader', { name }).closest('tr')!.querySelector('td')!.textContent;
const count = () => document.querySelector('[data-test-subj="treeTableCount"]')?.textContent;
const reset = () => screen.getByRole('button', { name: 'Filter zurücksetzen' });
const search = async (text: string) => {
  await userEvent.click(field());
  await userEvent.paste(text);
};
const ALL = ['Konten', 'Bank', 'Girokonto', 'Sparkonto', 'Depot', 'Kategorien', 'Miete'];

describe('SearchTree (PT-17, TB-13)', () => {
  it('counts the rows below the groups, and has no reset without a search (TB-2)', () => {
    renderTree();
    expect(count()).toBe('5 Konten und Kategorien');
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Spalten auswählen' })).toBeNull();
  });

  it('writes one row in the singular', () => {
    renderTree({ rows: [rows[1]] });
    expect(count()).toBe('1 Konto oder Kategorie');
  });

  it('shows a match with its parents and its children, and counts only the match', async () => {
    renderTree();
    await search('bank');
    expect(names()).toEqual(['Konten', 'Bank', 'Girokonto', 'Sparkonto']);
    expect(count()).toContain('1 von 5 Konten und Kategorien');
    await userEvent.click(reset());
    expect(names()).toEqual(ALL);
    expect(count()).toBe('5 Konten und Kategorien');
  });

  it('keeps the full sums of the parents', async () => {
    renderTree();
    await search('giro');
    expect(amount('Bank')).toBe(`12.500,00${NBSP}€`);
    expect(amount('Konten')).toBe(`16.600,00${NBSP}€`);
  });

  it('finds the rows by the field of each column', async () => {
    renderTree();
    await search('saldo>8000 -konto:bank');
    expect(names()).toEqual(['Konten', 'Bank', 'Sparkonto', 'Kategorien', 'Miete']);
    expect(count()).toContain('2 von 5 Konten und Kategorien');
  });

  it('opens the parents of a match during the search and closes them again after it', async () => {
    renderTree();
    await userEvent.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    expect(names()).not.toContain('Girokonto');
    await search('giro');
    expect(names()).toEqual(['Konten', 'Bank', 'Girokonto']);
    await userEvent.click(reset());
    expect(names()).toEqual(['Konten', 'Bank', 'Depot', 'Kategorien', 'Miete']);
  });

  it('closes them again also after a search without a match', async () => {
    renderTree();
    await userEvent.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    await search('gibtesnicht');
    expect(screen.queryByRole('treegrid')).toBeNull();
    await userEvent.click(reset());
    expect(names()).toEqual(['Konten', 'Bank', 'Depot', 'Kategorien', 'Miete']);
  });

  it('shows the empty state with the reset without a match (ST-2)', async () => {
    renderTree();
    await search('gibtesnicht');
    expect(screen.getByRole('heading', { name: 'Kein Konto gefunden', level: 3 })).toBeInTheDocument();
    expect(count()).toBeUndefined();
    expect(screen.getAllByRole('button', { name: 'Filter zurücksetzen' })).toHaveLength(1);
  });

  it('shows the empty state of the tree and no toolbar without rows (ST-1)', () => {
    renderTree({ rows: [] });
    expect(screen.getByRole('heading', { name: 'Noch keine Konten' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('reaches a row with the keys after the search (N-5)', async () => {
    renderTree();
    await search('giro');
    const row = (name: string) => screen.getByRole('rowheader', { name }).closest('tr')!;
    expect(row('Konten')).toHaveAttribute('tabindex', '0');
    row('Konten').focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(row('Girokonto')).toHaveFocus();
  });
});
