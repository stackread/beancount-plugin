// The rules of the filters of a search toolbar (TB-13, FL-9, H-34). A filter writes one clause of
// its field into the search text. Pure functions, no EUI component: ToolbarFilters.tsx shows the
// buttons. Each table names its filters in its `SearchSchema`, for example src/budget/search.ts.
import {
  executeQuery,
  selectedOptions,
  setFieldValues,
  type ParsedQuery,
  type QueryField,
  type QueryToken,
} from './querySyntax';
import { formatCount } from '../format';
import type { ListFilter, SearchSchema } from './types';

/** A menu filter shows only with 2 to 12 options (FL-9). */
export const MIN_MENU_OPTIONS = 2;
export const MAX_MENU_OPTIONS = 12;

/** One value of a filter: the value of the item and its text. */
export interface FilterOption {
  value: string;
  label: string;
}

/**
 * The options of a filter: the configured values of the status in their order, or the distinct
 * values of the field in the order of the filter or of the alphabet. The label is also the value in the search text, in lowercase.
 */
export function filterOptions<T>(schema: SearchSchema<T>, filter: ListFilter<T>, items: T[]): FilterOption[] {
  if (schema.status && schema.status.field === filter.field) {
    return Object.entries(schema.status.values).map(([value, entry]) => ({ value, label: entry.label }));
  }
  const values = new Set(items.map((item) => String(item[filter.field] ?? '')));
  const order = filter.order ?? [];
  const place = (value: string) => (order.includes(value) ? order.indexOf(value) : order.length);
  return [...values]
    .filter((value) => value !== '')
    .sort((a, b) => place(a) - place(b) || a.localeCompare(b, 'de'))
    .map((value) => ({ value, label: value }));
}

/** A filter that the toolbar shows, with its field of the search syntax and its options. */
export interface ShownFilter<T> {
  filter: ListFilter<T>;
  field: QueryField<T>;
  options: FilterOption[];
  /** The text of the value of a toggle: "Über Budget". Without it, the filter is a menu. */
  toggle?: string;
}

/**
 * The filters that the toolbar shows: each toggle, and each menu with 2 to 12 options. One option
 * selects nothing, and a longer list makes the menu too long. The field of a filter that does not
 * show stays in the search syntax.
 */
export function shownFilters<T>(schema: SearchSchema<T>, items: T[], fields: Array<QueryField<T>>): Array<ShownFilter<T>> {
  return (schema.filters ?? []).flatMap((filter): Array<ShownFilter<T>> => {
    const field = fields.find((candidate) => candidate.field === filter.field);
    if (!field) return [];
    const options = filterOptions(schema, filter, items);
    if (filter.toggle === undefined) {
      return options.length >= MIN_MENU_OPTIONS && options.length <= MAX_MENU_OPTIONS ? [{ filter, field, options }] : [];
    }
    return [{ filter, field, options, toggle: options.find((option) => option.value === filter.toggle)?.label ?? filter.toggle }];
  });
}

/**
 * The items that the table shows for a search: without the items that a filter hides at first
 * (`ListFilter.hiddenValues`, spec #133). A clause of the field of the filter in the search text
 * shows them. If the filters hide each item, the table shows all items: it is not empty (ST-1).
 */
export function listedItems<T>(schema: SearchSchema<T>, items: T[], tokens: Array<QueryToken<T>>): T[] {
  const hiding = (schema.filters ?? []).filter(
    (filter) =>
      (filter.hiddenValues ?? []).length > 0 &&
      !tokens.some((token) => token.type === 'clause' && token.field?.field === filter.field),
  );
  if (hiding.length === 0) return items;
  const listed = items.filter(
    (item) => !hiding.some((filter) => filter.hiddenValues!.includes(String(item[filter.field] ?? ''))),
  );
  return listed.length === 0 ? items : listed;
}

// ---- Toggles (spec #132: V16, V29, V30, T3, T6) ----

/** The toggles of one field. All texts are texts of the end user: "Über Budget". */
export interface ToggleGroup<T> {
  fields: Array<QueryField<T>>;
  field: QueryField<T>;
  /** The values that have a toggle, in the order of the buttons. */
  toggles: string[];
  /** The texts of all values of the field, so that a clause finds only its value. */
  options: string[];
}

/** The label of a toggle: "Über Budget (5)", without "(0)" (V29). */
export function toggleLabel(label: string, count: number): string {
  return count > 0 ? `${label} (${formatCount(count)})` : label;
}

/** The toggles that the search text selects alone: `status:budget` finds 2 values and presses none (T6). */
export function pressedToggles<T>(text: string, { fields, field, toggles, options }: ToggleGroup<T>): string[] {
  const selected = selectedOptions(text, fields, field, options);
  return toggles.filter((toggle) => selected.includes(toggle));
}

/**
 * The search text after a click on a toggle: it adds the value of the toggle to the clause of its
 * field, or removes it. The toggles of a field combine: `status:("über budget" ODER "ohne budget")`.
 */
export function switchToggle<T>(text: string, toggle: string, group: ToggleGroup<T>): string {
  const pressed = pressedToggles(text, group);
  const next = pressed.includes(toggle) ? pressed.filter((value) => value !== toggle) : [...pressed, toggle];
  return setFieldValues(text, group.fields, group.field, next, group.options);
}

/** The search text without the clause of the toggles. The other text stays. */
export function withoutToggles<T>(text: string, { fields, field, options }: ToggleGroup<T>): string {
  return setFieldValues(text, fields, field, [], options);
}

/**
 * The count of a toggle: the rows with its value in the result of the search without the clause of
 * the toggles (T3). So it is the number of rows that the toggle would show. `query` is the parsed
 * text of `withoutToggles`.
 */
export function toggleCount<T>(
  query: ParsedQuery | null,
  items: T[],
  toggle: string,
  { fields, field }: ToggleGroup<T>,
  searchFields: Array<keyof T & string>,
): number {
  const found = query ? executeQuery(query, items, fields, searchFields) : items;
  return found.filter((item) => field.valueOf(item) === toggle).length;
}
