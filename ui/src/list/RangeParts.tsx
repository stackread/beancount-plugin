// The common parts of the two popovers "Zeitraum auswählen" (FL-8): the period control of a page
// (src/budget/PeriodControl.tsx) and the date button of a table (DateControl.tsx). The parts: the
// list of the ranges, the two month fields and the focus.
// EUI pages (read December 2026, CR-15, IM-1 row "Period (FL-8)"):
// - components/display/list-group/: `EuiListGroupItem` with `label` and `onClick` renders a
//   button; `isActive` and `iconType` mark an item; `maxWidth={false}` uses the width of the parent.
// - components/forms/selection/basic-select/: `EuiSelect` with `options`, `value`, `onChange`,
//   `compressed`, `fullWidth`, `inputRef`. The page recommends 7 to 12 options, and `EuiSelect` has
//   no groups of options. So months of more than 12 options have two fields: the month and the year.
// - components/forms/layouts/row/: `EuiFormRow` gives its `label` to one control and sets the `id`
//   of that control. `labelType="legend"` makes a fieldset for a row of two controls; each of the
//   two controls then has an `aria-label` (EUI 124 puts the legend into a div, so the legend does
//   not name the fieldset). `display="rowCompressed"` is deprecated.
// Rules: FL-8 (the ranges and the month fields), CR-4 and A-10 (the selected range has a check icon
// and `aria-current`, not only a color), F-9 (month names through format.ts), PG-12 (after the
// selection of a range the focus is on the button; after a change of a month field it stays there).
import { useEffect, useRef, useState } from 'react';
import { EuiFlexGroup, EuiFlexItem, EuiFormRow, EuiListGroup, EuiListGroupItem, EuiSelect } from '@elastic/eui';
import { clampMonth } from '../budget/period';
import { formatMonth, formatMonthName } from '../format';

/** The title of the popover (CR-2). */
export const PERIOD_TITLE = 'Zeitraum auswählen';
const FIRST_MONTH_LABEL = 'Erster Monat';
const LAST_MONTH_LABEL = 'Letzter Monat';
/** The names of the two fields of one month, when the months have more than 12 options. */
const MONTH_PART_LABEL = 'Monat';
const YEAR_PART_LABEL = 'Jahr';
/** "Erster Monat: Jahr". The legend of `EuiFormRow` does not name its fieldset, so each field has the full name. */
const partLabel = (label: string, part: string) => `${label}: ${part}`;
/** The option of a month field for an open end. */
const OPEN_END = 'Offen';

/** The basic select has 12 options at maximum (EUI page of the basic select). */
const MAX_OPTIONS = 12;
/** The closing transition of EuiPopover in EUI 124 (250 ms), and a margin. */
const POPOVER_CLOSE_MS = 300;

/** The state of a popover, and the function that closes it after a selection. */
export function useRangePopover() {
  const [isOpen, setIsOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const focusTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(focusTimer.current), []);
  return {
    isOpen,
    setIsOpen,
    button,
    /**
     * Closes the popover and puts the focus on the button (PG-12). EuiPopover keeps its focus trap
     * during its closing transition: the trap takes back a focus that moves earlier.
     */
    closeAndFocus: () => {
      setIsOpen(false);
      window.clearTimeout(focusTimer.current);
      focusTimer.current = window.setTimeout(() => button.current?.focus(), POPOVER_CLOSE_MS);
    },
  };
}

interface NamedItem {
  id: string;
  label: string;
}

/**
 * The id of the one range with the mark, and the function that keeps the selection of the user. Two
 * ranges can be equal: in December "Dieses Jahr" and "Letzte 12 Monate". The mark is then on the
 * range that the user selected last, else on the first one.
 */
export function useMarkedRange<R extends NamedItem>(ranges: R[], isShown: (range: R) => boolean): [id: string | undefined, select: (id: string) => void] {
  const [lastId, setLastId] = useState<string | undefined>(undefined);
  const equal = ranges.filter(isShown);
  return [(equal.find((range) => range.id === lastId) ?? equal[0])?.id, setLastId];
}

export interface RangeListProps<R> {
  ranges: R[];
  /** The id of the range with the check icon. */
  markedId: string | undefined;
  onSelect: (range: R) => void;
}

export function RangeList<R extends NamedItem>({ ranges, markedId, onSelect }: RangeListProps<R>) {
  return (
    <EuiListGroup maxWidth={false}>
      {ranges.map((range) => {
        const isMarked = range.id === markedId;
        return (
          <EuiListGroupItem
            key={range.id}
            label={range.label}
            isActive={isMarked}
            // "empty" keeps the labels of the other ranges in one line with the marked one (CR-4).
            iconType={isMarked ? 'check' : 'empty'}
            aria-current={isMarked ? 'true' : undefined}
            onClick={() => onSelect(range)}
          />
        );
      })}
    </EuiListGroup>
  );
}

type End = 'from' | 'to';
/** A field that can get the focus after a change: the one field of an end, or its month or year. */
type FieldId = End | `${End}-month` | `${End}-year`;

export interface MonthFieldsProps {
  /** The two months as ISO months. `null`: an open end, only with `hasOpenEnd`. */
  from: string | null;
  to: string | null;
  /** The months that the fields offer, in their order. They have `from` and `to`. */
  months: string[];
  /** The fields also offer "Offen". */
  hasOpenEnd?: boolean;
  onChange: (end: End, month: string | null) => void;
}

/** The fields "Erster Monat" and "Letzter Monat". */
export function MonthFields({ from, to, months, hasOpenEnd = false, onChange }: MonthFieldsProps) {
  // EuiFormRow replaces the `id` of its control, so each field has a ref (PG-12).
  const fields = useRef<Partial<Record<FieldId, HTMLSelectElement | null>>>({});
  /** The field that gets the focus after the next render. */
  const pendingFocus = useRef<FieldId | null>(null);
  // A change can replace the one field of a month by its two fields (and back): then the focus goes
  // to the first field of that month.
  useEffect(() => {
    const target = pendingFocus.current;
    if (target === null) return;
    pendingFocus.current = null;
    const end = target.split('-')[0] as End;
    (fields.current[target] ?? fields.current[end] ?? fields.current[`${end}-month`])?.focus();
  }, [from, to]);
  const shared = {
    months,
    hasOpenEnd,
    fieldRef: (id: FieldId) => (node: HTMLSelectElement | null) => {
      fields.current[id] = node;
    },
    onChange: (end: End, month: string | null, id: FieldId) => {
      pendingFocus.current = id;
      onChange(end, month);
    },
  };
  return (
    <>
      <MonthField end="from" label={FIRST_MONTH_LABEL} value={from} {...shared} />
      <MonthField end="to" label={LAST_MONTH_LABEL} value={to} {...shared} />
    </>
  );
}

interface MonthFieldProps {
  end: End;
  label: string;
  value: string | null;
  months: string[];
  hasOpenEnd: boolean;
  onChange: (end: End, month: string | null, id: FieldId) => void;
  fieldRef: (id: FieldId) => (node: HTMLSelectElement | null) => void;
}

/**
 * One month field. With 12 options or fewer: one select with "Jänner 2026". With more: a select for
 * the month and a select for the year. The month select offers the months of the selected year. The
 * year select has the option "Offen", so that the month select has 12 options at maximum.
 */
function MonthField({ end, label, value, months, hasOpenEnd, onChange, fieldRef }: MonthFieldProps) {
  const openOption = hasOpenEnd ? [{ value: '', text: OPEN_END }] : [];
  if (months.length + openOption.length <= MAX_OPTIONS) {
    return (
      <EuiFormRow label={label} fullWidth>
        <EuiSelect
          compressed
          fullWidth
          inputRef={fieldRef(end)}
          options={[...openOption, ...months.map((month) => ({ value: month, text: formatMonth(month) }))]}
          value={value ?? ''}
          onChange={(event) => onChange(end, event.target.value || null, end)}
        />
      </EuiFormRow>
    );
  }
  const monthsOf = (year: string) => months.filter((month) => month.startsWith(year));
  const years = [...new Set(months.map((month) => month.slice(0, 4)))];
  const selectYear = (year: string): string | null => {
    if (year === '') return null;
    const offered = monthsOf(year);
    // From an open end: the whole year. Else the same month of the new year, or the nearest one.
    if (value === null) return end === 'from' ? offered[0] : offered[offered.length - 1];
    return clampMonth(`${year}${value.slice(4)}`, offered);
  };
  return (
    <EuiFormRow label={label} labelType="legend" fullWidth>
      <EuiFlexGroup gutterSize="s" responsive={false}>
        <EuiFlexItem grow={3}>
          <EuiSelect
            compressed
            fullWidth
            aria-label={partLabel(label, MONTH_PART_LABEL)}
            inputRef={fieldRef(`${end}-month`)}
            // An open end has no month: the user selects the year first.
            disabled={value === null}
            options={value === null ? openOption : monthsOf(value.slice(0, 4)).map((month) => ({ value: month, text: formatMonthName(month) }))}
            value={value ?? ''}
            onChange={(event) => onChange(end, event.target.value, `${end}-month`)}
          />
        </EuiFlexItem>
        <EuiFlexItem grow={2}>
          <EuiSelect
            compressed
            fullWidth
            aria-label={partLabel(label, YEAR_PART_LABEL)}
            inputRef={fieldRef(`${end}-year`)}
            options={[...openOption, ...years.map((year) => ({ value: year, text: year }))]}
            value={value?.slice(0, 4) ?? ''}
            onChange={(event) => onChange(end, selectYear(event.target.value), `${end}-year`)}
          />
        </EuiFlexItem>
      </EuiFlexGroup>
    </EuiFormRow>
  );
}
