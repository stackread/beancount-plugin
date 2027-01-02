// The selection of accounts and categories of the page "Ist" (spec #459, D6, D7, D9, D10, D17):
// pure functions for the parameter `konto` of the address, for a click on a row of the filter, and
// for the one row that stands for a selection in the chart and in the entries. No EUI component
// (IM-1): IstPage.tsx, AccountFilter.tsx and AccountDetails.tsx use them.
// Rules: PG-3 (the address keeps the selection), F-12 (short names), V-11 (one rule for a
// selection in the filter, the chart and the entries).
import { formatCount } from '../format';
import { withHashParam } from '../list/hashQuery';
import { findNode, type AccountNode } from './accountTree';

/** The address of the page "Ist". A link to the page with a selection starts with it (`withAccounts()`). */
export const IST_HASH = '#konten/ist';

/** The parameter of the address with the selected accounts: "konto=Assets:Bank:Giro,Expenses:Wohnen". */
export const ACCOUNT_PARAM = 'konto';

/** The id of the row that stands for a selection of 2 rows or more. No account has this name. */
export const SELECTION_ID = 'auswahl';

/** "Assets:Bank:Giro,Expenses:Wohnen" → the names. An empty part is no name. */
export function accountsOfParam(text: string): string[] {
  return [...new Set(text.split(',').map((part) => part.trim()).filter((part) => part !== ''))];
}

/** An account as a part of an address. The name stays readable: the colons stay, "Assets:Bank:Giro". */
export function accountInHash(id: string): string {
  return encodeURIComponent(id).replace(/%3A/gi, ':');
}

/** "?von=2026-07&bis=2026-12" stays, "Assets:Bank:Giro?q=miete" → "?q=miete". Without "?": "". */
export function queryOf(subPath?: string): string {
  const index = (subPath ?? '').indexOf('?');
  return index < 0 ? '' : (subPath ?? '').slice(index);
}

/** The names of the parameter `konto` of the hash (D7). */
export function accountsOfHash(subPath?: string): string[] {
  return accountsOfParam(new URLSearchParams(queryOf(subPath).replace(/^\?/, '')).get(ACCOUNT_PARAM) ?? '');
}

/**
 * The hash with the accounts in `konto` as the last parameter. Each other parameter stays. The
 * names stay readable: "#konten/ist?q=miete&konto=Assets:Bank:Giro,Expenses:Wohnen". An empty
 * selection removes the parameter.
 */
export function withAccounts(hash: string, ids: readonly string[]): string {
  const without = withHashParam(hash, ACCOUNT_PARAM, '');
  if (ids.length === 0) return without;
  return `${without}${without.includes('?') ? '&' : '?'}${ACCOUNT_PARAM}=${ids.map(accountInHash).join(',')}`;
}

/**
 * The rows of the tree with one of the names, in the order of the names (D7). An unknown name is
 * ignored, and the name of a group too: the filter has no row for a group. A row below another
 * selected row is ignored too: a selected parent includes each row below it (D6).
 */
export function selectedNodes(tree: readonly AccountNode[], ids: readonly string[]): AccountNode[] {
  const nodes = ids.map((id) => findNode(tree, id)).filter((node): node is AccountNode => node !== undefined && !node.isGroup);
  const included = new Set(nodes.flatMap(idsBelow));
  return nodes.filter((node) => !included.has(node.id));
}

/** The ids of each row below a row. */
export function idsBelow(node: AccountNode): string[] {
  return node.children.flatMap((child) => [child.id, ...idsBelow(child)]);
}

/** The ids of the rows above the row `id`, from the first level down. Empty for an unknown id. */
export function idsAbove(nodes: readonly AccountNode[], id: string, path: string[] = []): string[] {
  for (const node of nodes) {
    if (node.id === id) return path;
    const found = idsAbove(node.children, id, [...path, node.id]);
    if (found.length > 0) return found;
  }
  return [];
}

/**
 * The selection after a click on the row `id` (D6). A selected row leaves the selection. A new
 * row joins it, and each selected row below it and above it leaves: a selected parent includes the
 * rows below it.
 */
export function toggleAccount(tree: readonly AccountNode[], selected: readonly string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((item) => item !== id);
  const node = findNode(tree, id);
  if (!node) return [...selected];
  const related = new Set([...idsBelow(node), ...idsAbove(tree, id)]);
  return [...selected.filter((item) => !related.has(item)), id];
}

/** "none": no row. "accounts" or "categories": rows of one kind. "mixed": both kinds (D10). */
export type SelectionKind = 'none' | 'accounts' | 'categories' | 'mixed';

export function selectionKind(nodes: readonly AccountNode[]): SelectionKind {
  if (nodes.length === 0) return 'none';
  const categories = nodes.filter((node) => node.isCategory).length;
  if (categories === 0) return 'accounts';
  return categories === nodes.length ? 'categories' : 'mixed';
}

/** The noun of a selection of 2 rows or more, in the plural: "Konten", "Kategorien", "Konten und Kategorien" (D8). */
export function selectionNoun(nodes: readonly AccountNode[]): string {
  const kind = selectionKind(nodes);
  return kind === 'accounts' ? 'Konten' : kind === 'categories' ? 'Kategorien' : 'Konten und Kategorien';
}

/** The number of rows with their noun: "3 Konten", "2 Kategorien", "3 Konten und Kategorien" (D8). */
export function selectionName(nodes: readonly AccountNode[]): string {
  return `${formatCount(nodes.length)} ${selectionNoun(nodes)}`;
}

/**
 * The one row that stands for a selection (D9, D10): `undefined` without a row, the row itself
 * for one row, and for more rows a group with the selected rows below it. The group has no amount.
 * The chart shows one line for each row below it. The entries of the group are the entries of each
 * selected row, with the amount of the journal.
 */
export function selectionNode(nodes: readonly AccountNode[]): AccountNode | undefined {
  if (nodes.length === 0) return undefined;
  if (nodes.length === 1) return nodes[0];
  return {
    id: SELECTION_ID,
    name: selectionName(nodes),
    isGroup: true,
    isCategory: nodes.every((node) => node.isCategory),
    amount: null,
    units: [],
    // The chart reads the month ends of each row below the group, not of the group.
    monthEnds: [],
    closed: false,
    hasAccount: false,
    scope: nodes.flatMap((node) => node.scope),
    children: [...nodes],
  };
}

/** One row of the list of the filter "Konto" (D5). */
export interface AccountOption {
  /** The group label ("Konten"), or the path below the group with short names: "Bank › Giro". */
  label: string;
  /** The row of the tree. Not set for a group label. */
  node?: AccountNode;
}

/** The separator between the parts of a path (D5). */
export const PATH_SEPARATOR = ' › ';

/**
 * The rows of the list of the filter, in the order of the tree: a label for each group, then each
 * row below it with its path. The list has each closed account, also without a balance.
 */
export function accountOptions(tree: readonly AccountNode[]): AccountOption[] {
  const options: AccountOption[] = [];
  const add = (node: AccountNode, path: string[]) => {
    const names = [...path, node.name];
    options.push({ label: names.join(PATH_SEPARATOR), node });
    node.children.forEach((child) => add(child, names));
  };
  for (const group of tree) {
    options.push({ label: group.name });
    group.children.forEach((child) => add(child, []));
  }
  return options;
}
