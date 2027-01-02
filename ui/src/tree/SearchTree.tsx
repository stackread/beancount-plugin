// SearchTree: a TreeTable with the search toolbar above it (patterns PT-17 and PT-10, TB-13, spec
// #451, ticket #687).
// EUI pages (read January 2027, CR-15, IM-1): components/navigation/buttons/button/ (EuiButton, the
// action of the empty state), utilities/accessibility/ (EuiScreenReaderLive: present from the first
// render, not in a conditional wrapper). The pages of the toolbar are at the top of
// src/list/TableToolbar.tsx, the pages of the tree at the top of TreeTable.tsx.
// Rules: TB-2 and TB-13 (the count line and the toolbar), H-28 (the fields have the names of the
// columns), FL-9 and ST-2 (the reset), PT-17 (the rows during a search: treeSearch.ts).
import { useMemo } from 'react';
import { EuiButton, EuiScreenReaderLive, EuiSpacer } from '@elastic/eui';
import { RESET_FILTERS_LABEL, TableCount, TableToolbar, useTableSearch } from '../list/TableToolbar';
import type { ListTexts, SearchSchema, SearchTexts } from '../list/types';
import { checkColumnKeys, TreeTable, type TreeTableProps, type TreeTableTexts } from './TreeTable';
import { matchingTree, treeSearchItems, type TreeSearchItem } from './treeSearch';

export interface SearchTreeProps extends Omit<TreeTableProps, 'texts' | 'searchText'> {
  texts: Omit<TreeTableTexts, 'count'>;
  /** The texts of the toolbar. Write the object outside of the component, so that it stays the same. */
  search: {
    texts: SearchTexts;
    /** The empty state of a search without a match (ST-2). Its action is "Filter zurücksetzen". */
    noResults: ListTexts['noResults'];
  };
  /** The search text, when the page keeps it in the URL hash (PG-3). Without it, the tree keeps it itself. */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** The id of the open details next to the tree, and the function that closes them (`TableToolbar`). */
  openItemId?: string;
  onCloseItem?: () => void;
}

export function SearchTree({ rows, texts, search, query, onQueryChange, openItemId, onCloseItem, columns, ...treeProps }: SearchTreeProps) {
  // A column with the key of a fixed field would replace that field in the search: an error tells it.
  checkColumnKeys(columns ?? []);
  const { nameColumn, amountColumn } = texts;
  // Write `columns` outside of the component, so that the schema stays the same.
  const schema = useMemo<SearchSchema<TreeSearchItem>>(
    () => ({
      texts: search.texts,
      columns: [
        { field: 'name', name: nameColumn, type: 'text' },
        { field: 'amount', name: amountColumn, type: 'amount' },
        // Spec #459, D19: each optional column is a field of the search, with its type (H-28).
        ...(columns ?? []).map((column) => ({ field: column.key, name: column.title, type: column.type, searchName: column.searchName })),
      ],
      searchFields: ['name'],
    }),
    [search.texts, nameColumn, amountColumn, columns],
  );
  const items = useMemo(() => treeSearchItems(rows), [rows]);
  const state = useTableSearch({ schema, items, query, onQueryChange });
  const { hasFilter, matches } = state;
  const shown = useMemo(
    () => (hasFilter ? matchingTree(rows, new Set(matches.map((item) => item.id))) : rows),
    [hasFilter, matches, rows],
  );
  const hasRows = rows.length > 0;
  return (
    <>
      <EuiScreenReaderLive>{state.queryError ?? ''}</EuiScreenReaderLive>
      {hasRows && (
        <>
          <TableToolbar search={state} openItemId={openItemId} onCloseItem={onCloseItem} />
          <EuiSpacer size="m" />
        </>
      )}
      {/* The tree stays also without a match: it keeps the rows that the user closed. */}
      <TreeTable
        {...treeProps}
        columns={columns}
        rows={shown}
        texts={{
          ...texts,
          count: <TableCount search={state} />,
          empty: hasRows
            ? { ...search.noResults, action: <EuiButton onClick={state.resetFilters}>{RESET_FILTERS_LABEL}</EuiButton> }
            : texts.empty,
        }}
        searchText={hasFilter ? state.search : ''}
      />
    </>
  );
}
