// The filter buttons of a search toolbar: a menu of values or a toggle for one value (TB-13, FL-9).
// EUI pages (read January 2027, CR-15, IM-1):
//   components/navigation/buttons/filter-group/ (EuiFilterButton: `numFilters`, `hasActiveFilters`
//     and `numActiveFilters` for a menu; `isToggle` and `isSelected` for a toggle, with
//     `aria-pressed`; `withNext` between two toggles)
//   components/forms/selection/selectable/ (EuiSelectable with searchable and searchProps in a
//     popover; a width on the element around the list)
//   components/containers/popover/ (EuiPopover with panelPaddingSize="none")
// Rules: FL-9 (2 to 12 options, the count of a toggle), H-34 (a button changes only the clause of
// its field), CR-4 (a check icon marks a pressed toggle), IM-2 (custom CSS only with a marker).
import { useMemo, useState, type ReactNode } from 'react';
import { EuiFilterButton, EuiFilterGroup, EuiPopover, EuiSelectable, type EuiSelectableOption } from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import {
  listedItems,
  pressedToggles,
  switchToggle,
  toggleCount,
  toggleLabel,
  withoutToggles,
  type FilterOption,
  type ShownFilter,
  type ToggleGroup,
} from './filters';
import { fieldMatches, setFieldValues, type QueryField } from './querySyntax';
import type { TableSearch } from './TableToolbar';
import type { ListFilter } from './types';
import { useLastValidQuery } from './useQuerySearch';

// Icons, checked by the type of the EUI icon names. EUI 124 has no "arrowDown".
const ICON_MENU: EuiIconType = 'chevronSingleDown';
const ICON_PRESSED: EuiIconType = 'check';

export interface ToolbarFiltersProps<T> {
  /** The state of `useTableSearch`. */
  search: TableSearch<T>;
  /** The filters that show (`shownFilters()`). */
  filters: Array<ShownFilter<T>>;
  /**
   * The filter buttons that the page owns (spec #459, D18): the first buttons of the group. Such a
   * filter is not a clause of the search text, for example the accounts of the page "Ist".
   */
  pageFilters?: ReactNode;
}

/** The group of the filter buttons: the filters of the page, then the filters in the order of the configuration. */
export function ToolbarFilters<T>({ search, filters, pageFilters }: ToolbarFiltersProps<T>) {
  return (
    <EuiFilterGroup>
      {pageFilters}
      {filters.map((shown, index) =>
        shown.toggle === undefined ? (
          <FilterMenu key={shown.filter.field} search={search} {...shown} />
        ) : (
          <FilterToggle
            key={`${shown.filter.field}-${shown.toggle}`}
            search={search}
            field={shown.field}
            options={shown.options}
            toggle={shown.toggle}
            toggles={filters.flatMap((other) => (other.field === shown.field && other.toggle !== undefined ? [other.toggle] : []))}
            withNext={filters[index + 1]?.toggle !== undefined}
          />
        ),
      )}
    </EuiFilterGroup>
  );
}

interface FilterMenuProps<T> {
  search: TableSearch<T>;
  filter: ListFilter<T>;
  field: QueryField<T>;
  options: FilterOption[];
}

/** A button that opens the values of its field. Each selected value is in the clause of the field. */
function FilterMenu<T>({ search: { search, fields, changeSearch }, filter, field, options }: FilterMenuProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  // A typed clause marks the button; a click writes the clause (FL-9).
  const active = options.filter(({ label }) => fieldMatches(search, fields, field, label));
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      panelPaddingSize="none"
      button={
        <EuiFilterButton
          iconType={ICON_MENU}
          iconSide="right"
          onClick={() => setIsOpen((open) => !open)}
          isSelected={isOpen}
          numFilters={options.length}
          hasActiveFilters={active.length > 0}
          numActiveFilters={active.length}
        >
          {filter.label}
        </EuiFilterButton>
      }
    >
      <EuiSelectable
        aria-label={filter.label}
        listProps={{ isVirtualized: false }}
        searchable
        searchProps={{ placeholder: `${filter.label} durchsuchen`, compressed: true }}
        options={options.map(
          (option): EuiSelectableOption => ({
            key: option.value,
            label: option.label,
            checked: active.includes(option) ? 'on' : undefined,
          }),
        )}
        onChange={(next) => {
          const checked = next.filter((option) => option.checked === 'on').map((option) => option.label);
          changeSearch(setFieldValues(search, fields, field, checked, options.map((option) => option.label)));
        }}
      >
        {(list, searchBox) => (
          <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
            {searchBox}
            {list}
          </div>
        )}
      </EuiSelectable>
    </EuiPopover>
  );
}

interface FilterToggleProps<T> {
  search: TableSearch<T>;
  field: QueryField<T>;
  options: FilterOption[];
  toggle: string;
  toggles: string[];
  withNext: boolean;
}

/** A button for one value, with the number of rows that it would show. */
function FilterToggle<T>({ search: state, field, options, toggle, toggles, withNext }: FilterToggleProps<T>) {
  const { schema, items, fields, search, changeSearch } = state;
  const group: ToggleGroup<T> = { fields, field, toggles, options: options.map((option) => option.label) };
  // The count follows the last valid search, as the table does (FL-9, T3).
  const { validQuery, validTokens } = useLastValidQuery(withoutToggles(search, group), fields);
  const count = useMemo(
    () => toggleCount(validQuery, listedItems(schema, items, validTokens), toggle, group, schema.searchFields),
    [validQuery, validTokens, schema, items, toggle, field, fields],
  );
  const isPressed = pressedToggles(search, group).includes(toggle);
  return (
    <EuiFilterButton
      isToggle
      isSelected={isPressed}
      hasActiveFilters={isPressed}
      withNext={withNext}
      iconType={isPressed ? ICON_PRESSED : undefined}
      iconSide="left"
      onClick={() => changeSearch(switchToggle(search, toggle, group))}
    >
      {toggleLabel(toggle, count)}
    </EuiFilterButton>
  );
}
