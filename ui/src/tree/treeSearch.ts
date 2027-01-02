// The search of a tree of rows (pattern PT-17, TB-13, spec #451, ticket #687): the items that the
// search reads, the rows that show during a search, and the closed rows. No EUI component:
// SearchTree.tsx shows the toolbar and the tree.
// Rules: PT-17 (a match shows with its parents and its children; all parents are open), TB-2 (the
// count has the rows below the groups only), F-11 (the amounts do not follow the search).
import { useState } from 'react';
import type { TreeTableRow } from './TreeTable';

/** One row of the tree as the search reads it. */
export interface TreeSearchItem {
  id: string;
  name: string;
  amount: number | null;
  /**
   * The raw value of each optional column of the tree, by its key (`TreeTableRow.values`). A key
   * is never "id", "name" or "amount": `checkColumnKeys()` of TreeTable.tsx throws an error for it.
   */
  [column: string]: number | string | null;
}

/** One item for each row below the first level. A row of the first level is a group: it does not count (TB-2). */
export function treeSearchItems(rows: readonly TreeTableRow[]): TreeSearchItem[] {
  return rows.flatMap((group) => itemsBelow(group));
}

function itemsBelow(row: TreeTableRow): TreeSearchItem[] {
  return (row.children ?? []).flatMap((child) => [
    // The fixed fields come last: a value of `values` never replaces one of them.
    { ...child.values, id: child.id, name: child.name, amount: child.amount ?? null },
    ...itemsBelow(child),
  ]);
}

/** The rows with an id of `matches`, with each row above and below them. A row keeps its amount. */
export function matchingTree(rows: readonly TreeTableRow[], matches: ReadonlySet<string>): TreeTableRow[] {
  return rows.flatMap((row) => {
    if (matches.has(row.id)) return [row];
    const children = matchingTree(row.children ?? [], matches);
    return children.length === 0 ? [] : [{ ...row, children }];
  });
}

const NONE: ReadonlySet<string> = new Set();
type Change = (current: ReadonlySet<string>) => ReadonlySet<string>;

/**
 * The ids of the closed rows, and the function that changes them. Each new search text opens all
 * rows. A row that the user closes during a search is closed only for this text. Without a search
 * (`searchText` is empty), the rows that the user closed before the search are closed again.
 */
export function useClosedRows(searchText: string): [closed: ReadonlySet<string>, change: (change: Change) => void] {
  const [closed, setClosed] = useState(NONE);
  const [inSearch, setInSearch] = useState({ text: searchText, closed: NONE });
  // A new text starts again with no closed row, also a text that the user typed before.
  if (inSearch.text !== searchText) setInSearch({ text: searchText, closed: NONE });
  if (searchText === '') return [closed, setClosed];
  return [
    inSearch.text === searchText ? inSearch.closed : NONE,
    (change) => setInSearch((state) => ({ ...state, closed: change(state.closed) })),
  ];
}
