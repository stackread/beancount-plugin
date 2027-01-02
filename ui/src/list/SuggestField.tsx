// The search field of a table with a list of suggestions below it (pattern PT-10, rule H-36,
// spec #451, Q18 and Q19). The suggestions come from suggestions.ts.
// EUI pages (read January 2027, CR-15, IM-1):
//   components/containers/popover/, section "Popover attached to input element" (EuiInputPopover:
//     the panel has the width of the field; the page tells that the consumer gives the key
//     handlers; disableFocusTrap, so that the focus stays in the field)
//   components/forms/search-and-filter/search/ (EuiFieldSearch: inputRef, isClearable, isInvalid)
//   components/forms/selection/selectable/ (EuiSelectableListItem: one row of a list of options.
//     EuiSelectable itself has its own search field, which would be a second state of the text)
//   components/display/icons/, section "Tokens" (EuiToken: iconType)
// Rules: CR-14 and PG-12 (the combobox pattern of the WAI-ARIA APG: the focus stays in the field,
// `aria-activedescendant` names the active row), H-4a (a token has no `title`; the text of the row
// tells its type), H-21 (the last entry opens the syntax reference), H-36 (the list).
import { useId, useImperativeHandle, useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import {
  EuiFieldSearch,
  EuiIcon,
  EuiInputPopover,
  EuiPopoverFooter,
  EuiPopoverTitle,
  EuiSelectableListItem,
  EuiText,
  EuiToken,
  keys,
} from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import type { QueryField } from './querySyntax';
import { applySuggestion, suggest, type Suggestions, type SuggestionType } from './suggestions';
import { SYNTAX_HELP_BUTTON } from './SyntaxHelp';
import type { SearchSchema } from './types';

const TOKEN_TEXT: EuiIconType = 'tokenString';
const TOKEN_NUMBER: EuiIconType = 'tokenNumber';
const TOKEN_DATE: EuiIconType = 'tokenDate';
const TOKEN_OPERATOR: EuiIconType = 'tokenOperator';
const TOKEN_VALUE: EuiIconType = 'tokenKeyword';
const TOKENS: Record<SuggestionType, EuiIconType> = {
  string: TOKEN_TEXT,
  number: TOKEN_NUMBER,
  date: TOKEN_DATE,
  operator: TOKEN_OPERATOR,
  value: TOKEN_VALUE,
};

/** The accessible name of the list. */
export const SUGGESTIONS_LABEL = 'Vorschläge für die Suche';

export interface SuggestFieldControl {
  /** Puts the focus into the field. The list stays closed until the user types or clicks. */
  focus: () => void;
}

export interface SuggestFieldProps<T> {
  /** The search text. */
  value: string;
  onChange: (text: string) => void;
  schema: SearchSchema<T>;
  fields: Array<QueryField<T>>;
  /** The rows that the table shows without a search. The suggested values come from them. */
  items: T[];
  placeholder: string;
  isInvalid: boolean;
  /** Opens the syntax reference: the last entry of the list. */
  onShowSyntax: () => void;
  controlRef: RefObject<SuggestFieldControl>;
  /** `EuiFormRow` gives the id of the field and the id of its error to its child. */
  id?: string;
  'aria-describedby'?: string;
}

export function SuggestField<T>({
  value,
  onChange,
  schema,
  fields,
  items,
  placeholder,
  isInvalid,
  onShowSyntax,
  controlRef,
  ...formRowProps
}: SuggestFieldProps<T>) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  // The list can show: the field has the focus, and the user did not close the list.
  const [isWanted, setIsWanted] = useState(false);
  const [cursor, setCursor] = useState(value.length);
  // The row that the arrow keys selected, in the list with this key. A new list starts again.
  const [moved, setMoved] = useState<{ list: string; index: number } | null>(null);
  // The text and the cursor after a selection. The field can get the text later, for example from
  // the URL hash. The cursor then moves with the text.
  const pending = useRef<{ text: string; cursor: number } | null>(null);
  const isFocusWithoutList = useRef(false);

  useImperativeHandle(
    controlRef,
    () => ({
      focus: () => {
        isFocusWithoutList.current = true;
        inputRef.current?.focus();
        isFocusWithoutList.current = false;
      },
    }),
    [],
  );
  useLayoutEffect(() => {
    if (pending.current === null || inputRef.current?.value !== pending.current.text) return;
    inputRef.current.setSelectionRange(pending.current.cursor, pending.current.cursor);
    pending.current = null;
  });

  const position = Math.min(cursor, value.length);
  const suggestions = isWanted ? suggest({ text: value, cursor: position, schema, fields, items }) : null;
  const isOpen = suggestions !== null;
  // EuiPopover shows its content for a moment after it closes: keep the last list, so that the
  // panel does not become small first.
  const lastList = useRef<Suggestions | null>(null);
  if (suggestions) lastList.current = suggestions;
  const title = lastList.current?.title;
  const rows = lastList.current?.rows ?? [];
  const listKey = suggestions ? [suggestions.title, suggestions.from, ...rows.map((row) => row.text)].join('\n') : '';
  // The entry for the syntax reference is after the last row.
  const syntaxIndex = rows.length;
  const firstActive = suggestions?.isPreselected ? 0 : -1;
  const active = moved?.list === listKey ? moved.index : firstActive;
  const optionId = (index: number) => `${listId}-${index}`;

  const openList = () => setIsWanted(true);
  const closeList = () => {
    setIsWanted(false);
    setMoved(null);
  };
  const readCursor = () => setCursor(inputRef.current?.selectionEnd ?? value.length);
  const select = (index: number) => {
    if (!suggestions) return;
    if (index === syntaxIndex) {
      closeList();
      onShowSyntax();
      return;
    }
    const result = applySuggestion(value, suggestions, rows[index]);
    if (!result) return;
    pending.current = result;
    setCursor(result.cursor);
    setMoved(null);
    onChange(result.text);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === keys.ARROW_DOWN || event.key === keys.ARROW_UP) {
      event.preventDefault();
      if (!isOpen) {
        openList();
        return;
      }
      const count = syntaxIndex + 1;
      const step = event.key === keys.ARROW_DOWN ? 1 : -1;
      const from = active === -1 && step === -1 ? 0 : active;
      setMoved({ list: listKey, index: (from + step + count) % count });
    } else if (event.key === keys.ENTER && isOpen && active >= 0) {
      event.preventDefault();
      select(active);
    } else if (event.key === keys.ESCAPE && isOpen) {
      // The first Escape closes only the list: not a flyout of the page, and the text stays.
      event.preventDefault();
      event.stopPropagation();
      closeList();
    }
  };

  return (
    <EuiInputPopover
      fullWidth
      disableFocusTrap
      isOpen={isOpen}
      closePopover={closeList}
      panelPaddingSize="none"
      // The screen reader reads the active row from the field. So the panel is no dialog, and a new
      // list is no announcement. Without `aria-modal`, EUI turns `aria-live` off and makes the
      // panel a tab stop: `tabIndex` removes that stop.
      panelProps={{
        role: 'presentation',
        'aria-modal': undefined,
        tabIndex: -1,
        // A click in the list leaves the focus in the field.
        onMouseDown: (event) => event.preventDefault(),
      }}
      input={
        <EuiFieldSearch
          {...formRowProps}
          fullWidth
          inputRef={(element) => {
            inputRef.current = element;
          }}
          value={value}
          placeholder={placeholder}
          aria-label={schema.texts.searchPlaceholder}
          isInvalid={isInvalid}
          isClearable
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listId : undefined}
          aria-activedescendant={isOpen && active >= 0 ? optionId(active) : undefined}
          onChange={(event) => {
            setCursor(event.target.selectionEnd ?? event.target.value.length);
            openList();
            onChange(event.target.value);
          }}
          onFocus={() => {
            readCursor();
            if (!isFocusWithoutList.current) openList();
          }}
          onBlur={closeList}
          onClick={openList}
          onSelect={readCursor}
          onKeyDown={onKeyDown}
        />
      }
    >
      <EuiPopoverTitle paddingSize="s">{title}</EuiPopoverTitle>
      <div role="listbox" id={listId} aria-label={SUGGESTIONS_LABEL}>
        <ul role="presentation">
          {rows.map((row, index) => (
            <EuiSelectableListItem
              key={row.text}
              id={optionId(index)}
              isFocused={index === active}
              checked={index === active && row.insert !== undefined ? 'on' : undefined}
              showIcons={false}
              // The format of a value is a row without an action. The arrow keys reach it, so that a
              // screen reader reads it. Not `disabled`: its text color has a low contrast.
              aria-disabled={row.insert === undefined || undefined}
              onClick={row.insert === undefined ? undefined : () => select(index)}
              prepend={<EuiToken iconType={TOKENS[row.type]} />}
              append={
                row.description && (
                  <EuiText size="xs" color="subdued">
                    {row.description}
                  </EuiText>
                )
              }
            >
              {row.text}
            </EuiSelectableListItem>
          ))}
        </ul>
        <EuiPopoverFooter paddingSize="none">
          <ul role="presentation">
            <EuiSelectableListItem
              id={optionId(syntaxIndex)}
              isFocused={active === syntaxIndex}
              checked={active === syntaxIndex ? 'on' : undefined}
              showIcons={false}
              onClick={() => select(syntaxIndex)}
              prepend={<EuiIcon type="documentation" color="primary" aria-hidden />}
            >
              {SYNTAX_HELP_BUTTON}
            </EuiSelectableListItem>
          </ul>
        </EuiPopoverFooter>
      </div>
    </EuiInputPopover>
  );
}
