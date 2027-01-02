import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { TreeTableRow } from './TreeTable';
import { matchingTree, treeSearchItems, useClosedRows } from './treeSearch';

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
  { id: 'kategorien', name: 'Kategorien', children: [{ id: 'miete', name: 'Miete' }] },
];

/** The names of the rows with their level: "  Girokonto". */
const outline = (tree: readonly TreeTableRow[], indent = ''): string[] =>
  tree.flatMap((row) => [`${indent}${row.name}`, ...outline(row.children ?? [], `${indent}  `)]);

describe('treeSearchItems', () => {
  it('gives one item for each row below the groups, also for a parent', () => {
    expect(treeSearchItems(rows)).toEqual([
      { id: 'bank', name: 'Bank', amount: 12500 },
      { id: 'giro', name: 'Girokonto', amount: 4100 },
      { id: 'spar', name: 'Sparkonto', amount: 8400 },
      { id: 'depot', name: 'Depot', amount: 4100 },
      { id: 'miete', name: 'Miete', amount: null },
    ]);
  });
});

describe('matchingTree', () => {
  it('shows a match with its parents, without the other rows', () => {
    expect(outline(matchingTree(rows, new Set(['giro'])))).toEqual(['Konten', '  Bank', '    Girokonto']);
  });

  it('shows a match with all rows below it', () => {
    expect(outline(matchingTree(rows, new Set(['bank'])))).toEqual(['Konten', '  Bank', '    Girokonto', '    Sparkonto']);
    expect(outline(matchingTree(rows, new Set(['bank', 'giro'])))).toEqual(['Konten', '  Bank', '    Girokonto', '    Sparkonto']);
  });

  it('keeps the full sum of a parent', () => {
    const [konten] = matchingTree(rows, new Set(['giro']));
    expect(konten.amount).toBe(16600);
    expect(konten.children![0].amount).toBe(12500);
  });

  it('is empty without a match', () => {
    expect(matchingTree(rows, new Set())).toEqual([]);
  });
});

describe('useClosedRows', () => {
  const setup = () => renderHook(({ text }) => useClosedRows(text), { initialProps: { text: '' } });
  const close = (id: string) => (current: ReadonlySet<string>) => new Set([...current, id]);
  const closed = (view: ReturnType<typeof setup>) => [...view.result.current[0]];

  it('opens all rows during a search and closes the same rows after it', () => {
    const view = setup();
    act(() => view.result.current[1](close('bank')));
    expect(closed(view)).toEqual(['bank']);
    view.rerender({ text: 'giro' });
    expect(closed(view)).toEqual([]);
    view.rerender({ text: '' });
    expect(closed(view)).toEqual(['bank']);
  });

  it('keeps a row that the user closes during a search only for this search text', () => {
    const view = setup();
    act(() => view.result.current[1](close('bank')));
    view.rerender({ text: 'giro' });
    act(() => view.result.current[1](close('konten')));
    expect(closed(view)).toEqual(['konten']);
    view.rerender({ text: 'giroko' });
    expect(closed(view)).toEqual([]);
    view.rerender({ text: 'giro' });
    expect(closed(view)).toEqual([]);
    view.rerender({ text: '' });
    expect(closed(view)).toEqual(['bank']);
  });
});
