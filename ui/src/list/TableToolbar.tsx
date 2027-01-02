// The search toolbar of each table of a page or a tab (pattern PT-10, rule TB-13, spec #247, spec #451):
// `useTableSearch` (the state of the search), `TableToolbar` ("Spalten auswählen" in its own row,
// then one row with the control of the view, the search field, the date button and the filters) and `TableCount`
// (the count line with "Filter zurücksetzen"). ListTable uses them; a table without ListTable uses
// them with its own `SearchSchema`. The three parts do not need to be next to each other: a page can
// have a chart between the toolbar and the count line.
// EUI pages (read December 2026, CR-15, IM-1):
//   The pages of the search field with its suggestions are at the top of SuggestField.tsx.
//   components/forms/search-and-filter/search-bar/ (the query syntax of EuiSearchBar.Query).
//     The component EuiSearchBar is not used. Its grammar rejects German amounts and dates. It
//     reads a field name with an umlaut as free text, and its errors are English.
//     EuiSearchBarFilters is not used, because it does not show the count of the options.
//   components/navigation/buttons/button/ (EuiButtonEmpty of size xs, `flush="right"` at the right
//     end of a row)
//   components/layout/flex/ (EuiFlexGroup with `justifyContent`, `wrap` and `responsive={false}`)
//   components/forms/layouts/row/ (EuiFormRow: without a label, the control has an aria-label;
//     fullWidth for a search field; display="center" for a button next to a field)
//   components/forms/layouts/validation/ (isInvalid and error: tell what happened and how to fix
//     it; EuiFormRow connects the error with aria-describedby)
//   The pages of the date button are at the top of DateControl.tsx, the pages of the filter buttons
//   at the top of ToolbarFilters.tsx.
//   components/forms/selection/selectable/ (EuiSelectable in a popover; a width on the element
//     around the list)
//   components/containers/popover/ (EuiPopover with panelPaddingSize="none" and anchorPosition)
//   components/containers/flyout/ (the push flyout of SyntaxHelp next to the details of a row)
//   components/navigation/link/ (EuiLink with onClick is a button: the action of the error line)
//   utilities/accessibility/ (EuiScreenReaderLive: present from the first render, not in a
//     conditional wrapper)
// Rules: TB-2 and TB-13 (the count line and the toolbar of each table), FL-9 (a filter is a clause
// of the search text; the last valid result stays), H-20b (the placeholder is an example), H-21
// (the last entry of the suggestions), H-36 (the suggestions), H-22 and H-24 (the reference), H-28 to H-34 (the search syntax),
// E-17 (the error at the field after a pause), PG-3 (the search text in the URL through `query`
// and `onQueryChange`), IM-2 (custom CSS only with a marker).
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  EuiButtonEmpty,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiLink,
  EuiPopover,
  EuiSelectable,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import { formatCount, formatCountRange } from '../format';
import { DateControl } from './DateControl';
import { listedItems, shownFilters } from './filters';
import { executeQuery, queryFields, type ParsedQuery, type QueryField } from './querySyntax';
import { SuggestField, type SuggestFieldControl } from './SuggestField';
import { SYNTAX_HELP_BUTTON, SyntaxHelp, syntaxExamples } from './SyntaxHelp';
import { ToolbarFilters } from './ToolbarFilters';
import type { SearchSchema, SearchTexts } from './types';
import { LAST_VALID_NOTE, useQuerySearch } from './useQuerySearch';

// An icon, checked by the type of the EUI icon names.
const ICON_COLUMNS: EuiIconType = 'eye';

/** The text of the button that empties the search text (FL-9). */
export const RESET_FILTERS_LABEL = 'Filter zurücksetzen';
/** The text of the button that hides and shows columns. */
export const CHOOSE_COLUMNS_LABEL = 'Spalten auswählen';

export interface UseTableSearchOptions<T> {
  schema: SearchSchema<T>;
  /** All rows of the table. The filters take their options from them. */
  items: T[];
  /**
   * The search text, when the page keeps it, for example in the URL hash (PG-3). Give it together
   * with `onQueryChange`. Without it, the hook keeps the search text itself.
   */
  query?: string;
  /** Called with the new search text after each change of the search field or of a filter. */
  onQueryChange?: (query: string) => void;
  /** Called after each change of the search text by the user, for example to go to page 1. */
  onChange?: () => void;
}

/** The state of the search of one table. `TableToolbar` and `TableCount` read it. */
export interface TableSearch<T> {
  schema: SearchSchema<T>;
  items: T[];
  /** The fields of the search syntax (`queryFields`). */
  fields: Array<QueryField<T>>;
  /** The search text as the user typed it. It is the one state of the field and the filters (FL-9). */
  search: string;
  /** The query of the last text without an error. `null` before the first valid text. */
  validQuery: ParsedQuery | null;
  /** The message of the error after the pause, or `null` (E-17). */
  queryError: string | null;
  /** The search text is not empty: the count line shows "Filter zurücksetzen". */
  hasFilter: boolean;
  /**
   * The rows without the rows that a filter hides at first (`ListFilter.hiddenValues`), for the
   * last valid query (`listedItems`). Without `hiddenValues`, the same as `items`.
   */
  listed: T[];
  /** The rows of `listed` that the last valid query finds, in the order of `items` (FL-9). */
  matches: T[];
  changeSearch: (text: string) => void;
  /** Empties the search text and so each filter. */
  resetFilters: () => void;
}

/** The state of the search of one table: the search text, the parsed query, the error and the result. */
export function useTableSearch<T>({ schema, items, query, onQueryChange, onChange }: UseTableSearchOptions<T>): TableSearch<T> {
  const fields = useMemo(() => queryFields(schema), [schema]);
  const [ownSearch, setOwnSearch] = useState('');
  const search = query ?? ownSearch;
  // The table shows the result of the last search without an error. The error shows after a
  // pause, so that it does not show while the user types a clause.
  const { validQuery, validTokens, queryError } = useQuerySearch(search, fields);
  // The items without the items that a filter hides at first (`hiddenValues`).
  const listed = useMemo(() => listedItems(schema, items, validTokens), [schema, items, validTokens]);
  const matches = useMemo(
    () => (validQuery ? executeQuery(validQuery, listed, fields, schema.searchFields) : listed),
    [listed, validQuery, fields, schema.searchFields],
  );
  const changeSearch = (text: string) => {
    if (query === undefined) setOwnSearch(text);
    onQueryChange?.(text);
    onChange?.();
  };
  return {
    schema,
    items,
    fields,
    search,
    validQuery,
    queryError,
    hasFilter: search.trim() !== '',
    listed,
    matches,
    changeSearch,
    resetFilters: () => changeSearch(''),
  };
}

/** One entry of "Spalten auswählen". */
export interface ToolbarColumn {
  key: string;
  label: string;
  visible: boolean;
}

export interface TableToolbarProps<T> {
  /** The state of `useTableSearch`. */
  search: TableSearch<T>;
  /** One control at the left of the search field, for example the button group of a grid. */
  controls?: ReactElement;
  /**
   * Filter buttons that the page owns, as `EuiFilterButton` elements (spec #459, D18). They are the
   * first buttons of the filter row. Such a filter is not a clause of the search text (the
   * exception to FL-9 and H-34): "Filter zurücksetzen" does not change it.
   */
  pageFilters?: ReactNode;
  /**
   * The columns that the user can hide. Without it, the toolbar has no row with "Spalten
   * auswählen". Leave it out when the user can hide no column.
   * `onChange` gets the keys of the hidden columns; keep at least one column visible.
   */
  columns?: { options: ToolbarColumn[]; onChange: (hidden: Set<string>) => void };
  /** The id of the row whose details are open. The syntax reference closes when it is set (PT-8). */
  openItemId?: string;
  /** Closes the details of the open row. The entry "Suchsyntax anzeigen" calls it first (H-11). */
  onCloseItem?: () => void;
}

/**
 * The toolbar above a table (TB-13). From top to bottom: a small row with "Spalten auswählen" at
 * the right end when `columns` is given, then one row with the control of the view, the search
 * field with the search syntax, the date button when the schema has `date`, and the filters. "Filter zurücksetzen" is in `TableCount`.
 */
export function TableToolbar<T>({ search: state, controls, pageFilters, columns, openItemId, onCloseItem }: TableToolbarProps<T>) {
  const { schema, items, fields, search, queryError, changeSearch } = state;
  // The syntax reference of the table (H-21). Its first example is the placeholder (H-20b).
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const fieldRef = useRef<SuggestFieldControl>(null);
  const openerRef = useRef<HTMLDivElement>(null);
  // The items that show at first. The examples and the suggested values come from them, so that an
  // example or a value finds a row.
  const firstItems = useMemo(() => listedItems(schema, items, []), [schema, items]);
  const examples = useMemo(() => syntaxExamples(schema, fields, firstItems), [schema, fields, firstItems]);
  // The details of a row open in the same place (PT-8). One flyout shows next to the table: the
  // reference closes when the details open, and the details close before the reference opens.
  const [isHelpPending, setIsHelpPending] = useState(false);
  useEffect(() => {
    if (openItemId !== undefined) {
      setIsHelpOpen(false);
    } else if (isHelpPending) {
      setIsHelpPending(false);
      setIsHelpOpen(true);
    }
  }, [openItemId, isHelpPending]);
  const showHelp = () => {
    if (openItemId !== undefined && onCloseItem) {
      setIsHelpPending(true);
      onCloseItem();
    } else {
      setIsHelpOpen(true);
    }
  };

  // The date button for the date column that the table names (FL-8).
  const date = schema.date;
  const dateColumn = schema.columns.find((column) => column.field === date?.field);
  const dateField = fields.find((field) => field.field === date?.field && field.kind === 'date');
  const filters = useMemo(() => shownFilters(schema, items, fields), [schema, items, fields]);
  // Each element beside the search field sits in an EuiFormRow with display="center": the row is
  // as high as the search field, so the element stays in line with it when the error line opens
  // under the field (components/forms/layouts/row/).
  return (
    <>
      {columns && (
        // Out of the way of the search field (spec #451, Q14).
        <>
          <EuiFlexGroup justifyContent="flexEnd" responsive={false}>
            <EuiFlexItem grow={false}>
              <ColumnsControl {...columns} />
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiSpacer size="xs" />
        </>
      )}
      <EuiFlexGroup gutterSize="s" alignItems="flexStart" wrap>
        {controls && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">{controls}</EuiFormRow>
          </EuiFlexItem>
        )}
        <EuiFlexItem ref={openerRef} grow style={{ minWidth: '16em' }} /* ui-standard-ignore: IM-2 c: the search field with its example query needs 16em */>
          {/* The error shows at the field, not in a tooltip or a toast (E-17, AP-8). EuiFormRow
              connects it with aria-describedby. Two messages name the syntax reference, so the
              error has its action too. The list of suggestions covers the error while it is open. */}
          <EuiFormRow
            fullWidth
            isInvalid={queryError !== null}
            error={
              queryError === null ? undefined : (
                <>
                  {queryError} <EuiLink onClick={showHelp}>{SYNTAX_HELP_BUTTON}</EuiLink>
                </>
              )
            }
          >
            <SuggestField
              controlRef={fieldRef}
              value={search}
              onChange={changeSearch}
              schema={schema}
              fields={fields}
              items={firstItems}
              // An example of the syntax (H-20b). The accessible name tells what the field searches.
              placeholder={examples[0]?.query ?? schema.texts.searchPlaceholder}
              isInvalid={queryError !== null}
              onShowSyntax={showHelp}
            />
          </EuiFormRow>
        </EuiFlexItem>
        {date && dateColumn && dateField && (
          <EuiFlexItem grow={false}>
            <DateControl
              setting={date}
              label={dateColumn.name}
              dateField={{ fields, field: dateField, unit: dateColumn.type === 'month' ? 'month' : 'day' }}
              items={firstItems}
              search={search}
              changeSearch={changeSearch}
            />
          </EuiFlexItem>
        )}
        {(filters.length > 0 || pageFilters) && (
          <EuiFlexItem grow={false}>
            <ToolbarFilters search={state} filters={filters} pageFilters={pageFilters} />
          </EuiFlexItem>
        )}
      </EuiFlexGroup>
      {isHelpOpen && (
        <SyntaxHelp
          config={schema}
          fields={fields}
          examples={examples}
          onClose={() => setIsHelpOpen(false)}
          returnFocus={() => fieldRef.current?.focus()}
          openerRef={openerRef}
        />
      )}
    </>
  );
}

/** The button "Spalten auswählen" with the list of the columns. */
function ColumnsControl({ options, onChange }: NonNullable<TableToolbarProps<unknown>['columns']>) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      panelPaddingSize="none"
      anchorPosition="downRight"
      button={
        <EuiButtonEmpty size="xs" flush="right" iconType={ICON_COLUMNS} onClick={() => setIsOpen((open) => !open)}>
          {CHOOSE_COLUMNS_LABEL}
        </EuiButtonEmpty>
      }
    >
      <EuiSelectable
        aria-label={CHOOSE_COLUMNS_LABEL}
        listProps={{ isVirtualized: false }}
        options={options.map((column) => ({
          key: column.key,
          label: column.label,
          checked: column.visible ? 'on' : undefined,
        }))}
        onChange={(next) => {
          onChange(new Set(next.filter((option) => option.checked !== 'on').map((option) => String(option.key))));
        }}
      >
        {(list) => (
          <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
            {list}
          </div>
        )}
      </EuiSelectable>
    </EuiPopover>
  );
}

/** The rows of a page of a table, counted from 1. */
export interface CountRange {
  first: number;
  last: number;
}

/**
 * The text of the count line (TB-2): "1–25 von 112 Einträgen" with a range, "14 Kategorien"
 * without a search, "5 von 14 Kategorien" during a search.
 */
function countText(texts: SearchTexts, shown: number, total: number, isSearching: boolean, range?: CountRange): string {
  const { singular, plural, pluralDative = plural } = texts;
  if (range) {
    const rows = range.first === range.last ? formatCount(range.first) : formatCountRange(range.first, range.last);
    return `${rows} von ${formatCount(shown)} ${shown === 1 ? singular : pluralDative}`;
  }
  if (isSearching) return `${formatCount(shown)} von ${formatCount(total)} ${total === 1 ? singular : pluralDative}`;
  return `${formatCount(shown)} ${shown === 1 ? singular : plural}`;
}

export interface TableCountProps<T> {
  /** The state of `useTableSearch`. */
  search: TableSearch<T>;
  /** Only for a table with pages: the rows of the page that shows. */
  range?: CountRange;
  /** In place of the count: the bulk actions of the selected rows (TB-4). */
  children?: ReactNode;
  'data-test-subj'?: string;
}

/**
 * The count line directly above the header of a table (TB-2), with "Filter zurücksetzen" at the
 * right end when the search text is not empty (FL-9). During an error of the search, it adds
 * "Ergebnis der letzten gültigen Suche". It does not announce the error: render
 * `<EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>` once, outside of each
 * conditional wrapper, so that it is present from the first render (utilities/accessibility/).
 */
export function TableCount<T>({ search, range, children, 'data-test-subj': testSubject }: TableCountProps<T>) {
  // The rows that a filter hides at first do not count (`ListFilter.hiddenValues`).
  const text = countText(search.schema.texts, search.matches.length, search.listed.length, search.hasFilter, range);
  return (
    <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false}>
      {/* The text wraps in its own space, so the reset stays at the right end (TB-13). */}
      <EuiFlexItem>
        {children ?? (
          <EuiText size="s" color="subdued" data-test-subj={testSubject}>
            <p>{search.queryError ? `${text}, ${LAST_VALID_NOTE}` : text}</p>
          </EuiText>
        )}
      </EuiFlexItem>
      {search.hasFilter && (
        <EuiFlexItem grow={false}>
          <EuiButtonEmpty size="xs" flush="right" onClick={search.resetFilters}>
            {RESET_FILTERS_LABEL}
          </EuiButtonEmpty>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
  );
}
