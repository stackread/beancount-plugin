// The filter "Konto" of the page "Ist" (spec #459, D5 and D6): a filter button for the filter row
// of the search toolbar (`TableToolbar.pageFilters`). It opens a popover with a search field and
// the list of all accounts and categories. The selection applies at once, and the popover stays
// open. The page keeps the selection in the address (accountSelection.ts). A page that shows the
// filter at more than one place keeps the open state too (`isOpen`, `onOpenChange`): the popover
// then stays open when the filter moves to a different place.
// EUI pages (read January 2027, CR-15, IM-1):
//   components/navigation/buttons/filter-group/ (EuiFilterButton: `numFilters`, `hasActiveFilters`
//     and `numActiveFilters` for a menu of values; `isSelected` with the icon `chevronSingleDown`
//     sets `aria-expanded`; many values: a popover with a searchable EuiSelectable),
//   components/forms/selection/selectable/ (`searchable`, `searchProps`; an option with
//     `isGroupLabel`, `prepend` and `append`; `height` as a number: the list scrolls; a width on the
//     element around the list in a popover),
//   components/containers/popover/ (`panelPaddingSize="none"`; EuiPopoverFooter with `paddingSize`;
//     a popover is for a simple task; work in a popover is saved at once),
//   getting-started/theming/tokens/sizing/ (`euiTheme.size.base` and a multiple of it with `calc()`),
//   components/navigation/buttons/button/ (EuiButtonEmpty of size `s`, `flush="left"`),
//   components/display/badge/ (one line of text, the `default` color).
// Rules: FL-9 (the active filter is marked; "Anwenden" only for a filter that waits), S-3, CR-2
// (verb and noun), PG-11 (a closed account has a badge with a text), F-12 (short names), CR-4 (the
// token tells the type with its icon and its shape), PG-12 (the keyboard reaches each option), IM-2.
import { useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiButtonEmpty,
  EuiFilterButton,
  EuiPopover,
  EuiPopoverFooter,
  EuiSelectable,
  useEuiTheme,
  type EuiSelectableOption,
} from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import { AccountToken } from '../tree/accountToken';
import { accountOptions, toggleAccount } from './accountSelection';
import { CLOSED_LABEL, type AccountNode } from './accountTree';

// An icon, checked by the type of the EUI icon names. EUI 124 has no "arrowDown".
const ICON_MENU: EuiIconType = 'chevronSingleDown';

/** The text of the filter button and the accessible name of its list (H-28). */
export const ACCOUNT_FILTER_LABEL = 'Konto';
/** The action that removes the selection (FL-9, CR-2). */
export const SHOW_ALL_ACCOUNTS = 'Alle Konten anzeigen';
export const ACCOUNT_FILTER_SEARCH = 'Konten und Kategorien durchsuchen';

/** The greatest height of the list, as a multiple of `euiTheme.size.base`: the popover fits a low window, and the list scrolls (D5). */
const LIST_HEIGHT_UNITS = 20;

export interface AccountFilterProps {
  /** The whole tree of `accountTree()`. */
  tree: readonly AccountNode[];
  /** The ids of the selected rows. */
  selected: readonly string[];
  /** Called with the new selection after each click on a row, and with `[]` by "Alle Konten anzeigen". */
  onChange: (ids: string[]) => void;
  /**
   * `true`: the popover is open. Give it with `onOpenChange` when the page shows the filter at more
   * than one place: the page keeps the state, and the popover stays open at the new place (D5).
   * Without it, the filter keeps the state itself.
   */
  isOpen?: boolean;
  /** Called with the new open state of the popover. */
  onOpenChange?: (isOpen: boolean) => void;
}

export function AccountFilter({ tree, selected, onChange, isOpen: isOpenOfPage, onOpenChange }: AccountFilterProps) {
  const { euiTheme } = useEuiTheme();
  const [isOpenOfFilter, setIsOpenOfFilter] = useState(false);
  const isOpen = isOpenOfPage ?? isOpenOfFilter;
  const setIsOpen = (next: boolean) => {
    setIsOpenOfFilter(next);
    onOpenChange?.(next);
  };
  const rows = useMemo(() => accountOptions(tree), [tree]);
  const options = useMemo(
    () =>
      rows.map((row): EuiSelectableOption => {
        if (!row.node) return { label: row.label, isGroupLabel: true };
        const { node } = row;
        return {
          key: node.id,
          label: row.label,
          checked: selected.includes(node.id) ? 'on' : undefined,
          prepend: node.tokenType ? <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} /> : undefined,
          append: node.closed ? <EuiBadge color="default">{CLOSED_LABEL}</EuiBadge> : undefined,
        };
      }),
    [rows, selected],
  );
  const count = rows.filter((row) => row.node).length;

  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      panelPaddingSize="none"
      button={
        <EuiFilterButton
          iconType={ICON_MENU}
          iconSide="right"
          onClick={() => setIsOpen(!isOpen)}
          isSelected={isOpen}
          numFilters={count}
          hasActiveFilters={selected.length > 0}
          numActiveFilters={selected.length}
        >
          {ACCOUNT_FILTER_LABEL}
        </EuiFilterButton>
      }
    >
      <EuiSelectable
        aria-label={ACCOUNT_FILTER_LABEL}
        // Not virtualized, as the other filters of the toolbar: a row can have a badge. The element
        // around the list has the height and scrolls.
        listProps={{ isVirtualized: false }}
        searchable
        searchProps={{ placeholder: ACCOUNT_FILTER_SEARCH, 'aria-label': ACCOUNT_FILTER_SEARCH, compressed: true }}
        options={options}
        onChange={(_next, _event, changed) => {
          // A selected parent includes the rows below it (D6): one rule for each click.
          if (changed.key !== undefined) onChange(toggleAccount(tree, selected, String(changed.key)));
        }}
      >
        {(list, searchBox) => (
          <div style={{ inlineSize: '22em', maxInlineSize: 'calc(100vw - 2em)' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
            {searchBox}
            <div className="eui-yScroll" style={{ maxBlockSize: `calc(${euiTheme.size.base} * ${LIST_HEIGHT_UNITS})` }} /* ui-standard-ignore: IM-2 e: spec #459 D5, the list has a greatest height of 20 times euiTheme.size.base and scrolls inside the popover; EuiSelectable sets a height only for a virtualized list */>
              {list}
            </div>
          </div>
        )}
      </EuiSelectable>
      <EuiPopoverFooter paddingSize="s">
        <EuiButtonEmpty size="s" flush="left" isDisabled={selected.length === 0} onClick={() => onChange([])}>
          {SHOW_ALL_ACCOUNTS}
        </EuiButtonEmpty>
      </EuiPopoverFooter>
    </EuiPopover>
  );
}
