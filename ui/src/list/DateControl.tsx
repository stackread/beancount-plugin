// The date button of the search toolbar (TB-13, FL-8, spec #451): a filter button that shows the
// range of the date column, and a popover with the ranges, two fields and "Zeitraum zurücksetzen".
// EUI pages (read January 2027, CR-15, IM-1):
//   components/navigation/buttons/filter-group/ (EuiFilterButton with `hasActiveFilters` and
//     `isSelected` as the button of a popover)
//   components/containers/popover/ (EuiPopover with EuiPopoverTitle and `aria-labelledby`;
//     `initialFocus`, `focusTrapProps`)
//   components/display/list-group/ (EuiListGroupItem with `label`, `onClick`, `isActive`)
//   components/forms/date-and-time/date-picker/ (EuiDatePicker: `selected` and `onChange` with
//     moment objects, `dateFormat`, `locale`, `minDate`, `maxDate`, `openToDate`; the props of
//     react-datepicker, for example `previousMonthButtonLabel`)
//   components/forms/selection/basic-select/ and components/forms/layouts/row/ (EuiSelect in
//     EuiFormRow), utilities/accessibility/ (EuiScreenReaderOnly)
// Rules: H-34 and FL-9 (the button changes only the conditions of its field; a typed condition
// marks it), FL-8 (the ranges), F-8 to F-10 (dates, months, ranges), CR-4 (a check icon marks the
// selected range), CR-1 (German calendar, calendarLocale.ts), PG-12 (focus), IM-2.
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import moment, { type Moment } from 'moment';
import {
  EuiButtonEmpty,
  EuiDatePicker,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiHorizontalRule,
  EuiListGroup,
  EuiListGroupItem,
  EuiPopover,
  EuiPopoverTitle,
  EuiScreenReaderOnly,
  EuiSelect,
  useGeneratedHtmlId,
} from '@elastic/eui';
import { formatMonth } from '../format';
import { CALENDAR_LOCALE } from './calendarLocale';
import {
  clearDateConditions,
  CUSTOM_CONDITION,
  dateRangeText,
  firstDayOf,
  isSameRange,
  lastDayOf,
  namedRanges,
  rangesWithRows,
  readDateCondition,
  withFirst,
  withLast,
  writeDateRange,
  type DateField,
  type DateRange,
} from './dateRange';
import type { DateSetting } from './types';

export const DATE_TITLE = 'Zeitraum auswählen';
export const FIRST_DAY_LABEL = 'Erster Tag';
export const LAST_DAY_LABEL = 'Letzter Tag';
export const FIRST_MONTH_LABEL = 'Erster Monat';
export const LAST_MONTH_LABEL = 'Letzter Monat';
export const RESET_DATE_LABEL = 'Zeitraum zurücksetzen';
/** The option of a month field for an open end. */
const OPEN_END = 'Alle';
const CALENDAR_HINT = 'Mit der Pfeiltaste nach unten wechselst du in den Kalender. Escape schließt ihn.';

const ISO_DAY = 'YYYY-MM-DD';
// The first format shows the value (F-8). The second one also reads "7.12.2026".
const DAY_FORMATS = ['DD.MM.YYYY', 'D.M.YYYY'];

const toMoment = (day: string): Moment => moment(day, ISO_DAY);

export interface DateControlProps<T> {
  setting: DateSetting<T>;
  /** The title of the date column: the text of the button without a range. */
  label: string;
  dateField: DateField<T>;
  /** The rows that the table shows without a search. */
  items: T[];
  search: string;
  changeSearch: (text: string) => void;
}

/** The closing transition of EuiPopover in EUI 124 (250 ms), and a margin. */
const POPOVER_CLOSE_MS = 300;

/** The button with the range of the date column, and its popover. */
export function DateControl<T>({ setting, label, dateField, items, search, changeSearch }: DateControlProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'dateControlTitle' });
  const button = useRef<HTMLButtonElement | null>(null);
  const focusTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(focusTimer.current), []);
  /** Closes the popover after a selection. The focus goes to the button when the focus trap of EuiPopover is gone (PG-12). */
  const close = () => {
    setIsOpen(false);
    window.clearTimeout(focusTimer.current);
    focusTimer.current = window.setTimeout(() => button.current?.focus(), POPOVER_CLOSE_MS);
  };
  const { field, unit } = dateField;
  const dates = useMemo(
    () => items.map((item) => field.valueOf(item)).filter((value): value is string => typeof value === 'string' && value !== ''),
    [items, field],
  );
  const ranges = useMemo(() => rangesWithRows(namedRanges(setting), dates), [setting, dates]);
  const { range, isCustom, canReset } = readDateCondition(search, dateField);
  const text = isCustom ? CUSTOM_CONDITION : dateRangeText(range, unit);
  const change = (next: DateRange) => changeSearch(writeDateRange(search, dateField, next));
  const fieldProps = { range, dates, today: setting.today, onChange: change };
  return (
    <EuiFilterGroup>
      <EuiPopover
        isOpen={isOpen}
        closePopover={() => setIsOpen(false)}
        panelPaddingSize="s"
        aria-labelledby={titleId}
        button={
          <EuiFilterButton
            buttonRef={button}
            iconType="calendar"
            iconSide="left"
            onClick={() => setIsOpen((open) => !open)}
            isSelected={isOpen}
            hasActiveFilters={text !== null}
            // The column stands first: the period control of a page has the same title (FL-8).
            aria-label={`${text === null ? label : `${label}: ${text}`}, ${DATE_TITLE}`}
          >
            {text ?? label}
          </EuiFilterButton>
        }
      >
        <EuiPopoverTitle id={titleId}>{DATE_TITLE}</EuiPopoverTitle>
        <div style={{ width: '24em' }} /* ui-standard-ignore: IM-2 c: the two fields of the range with a date each need 24em */>
          {ranges.length > 0 && (
            <>
              <EuiListGroup maxWidth={false}>
                {ranges.map((named) => {
                  const isSelected = !isCustom && isSameRange(named.range, range);
                  return (
                    <EuiListGroupItem
                      key={named.id}
                      label={named.label}
                      isActive={isSelected}
                      // "empty" keeps the labels of the other ranges in one line (CR-4).
                      iconType={isSelected ? 'check' : 'empty'}
                      aria-current={isSelected ? 'true' : undefined}
                      onClick={() => {
                        close();
                        change(named.range);
                      }}
                    />
                  );
                })}
              </EuiListGroup>
              <EuiHorizontalRule margin="s" />
            </>
          )}
          {unit === 'month' ? <MonthFields {...fieldProps} /> : <DayFields {...fieldProps} />}
          <EuiHorizontalRule margin="s" />
          <EuiFlexGroup justifyContent="flexEnd" responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiButtonEmpty
                size="s"
                isDisabled={!canReset}
                onClick={() => {
                  close();
                  changeSearch(clearDateConditions(search, dateField));
                }}
              >
                {RESET_DATE_LABEL}
              </EuiButtonEmpty>
            </EuiFlexItem>
          </EuiFlexGroup>
        </div>
      </EuiPopover>
    </EuiFilterGroup>
  );
}

interface RangeFieldsProps {
  range: DateRange;
  /** The dates of the rows, as an ISO day or an ISO month. */
  dates: string[];
  today: string;
  onChange: (range: DateRange) => void;
}

/** The fields "Erster Tag" and "Letzter Tag" with a calendar. */
function DayFields({ range, dates, today, onChange }: RangeFieldsProps) {
  // Whole years around the rows, the running day and the range, so that the user can type each day near them.
  const years = [...dates, today, range.from, range.to].flatMap((day) => (day === null ? [] : [day.slice(0, 4)])).sort();
  const shared = {
    startDate: range.from === null ? null : toMoment(range.from),
    endDate: range.to === null ? null : toMoment(range.to),
    minDate: toMoment(`${years[0]}-01-01`),
    maxDate: toMoment(`${years[years.length - 1]}-12-31`),
  };
  return (
    <EuiFlexGroup gutterSize="s" responsive={false}>
      <EuiFlexItem>
        <DayField
          label={FIRST_DAY_LABEL}
          day={range.from}
          openTo={range.to ?? today}
          onChange={(day) => onChange(withFirst(range, day, 'day'))}
          {...shared}
        />
      </EuiFlexItem>
      <EuiFlexItem>
        <DayField
          label={LAST_DAY_LABEL}
          day={range.to}
          openTo={range.from ?? today}
          onChange={(day) => onChange(withLast(range, day, 'day'))}
          {...shared}
        />
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}

interface DayFieldProps extends Pick<ComponentProps<typeof EuiDatePicker>, 'startDate' | 'endDate' | 'minDate' | 'maxDate'> {
  label: string;
  day: string | null;
  /** The day whose month the calendar shows without a selected day. */
  openTo: string;
  onChange: (day: string | null) => void;
}

function DayField({ label, day, openTo, onChange, ...limits }: DayFieldProps) {
  const labelId = useGeneratedHtmlId({ prefix: 'dayFieldLabel' });
  const hintId = useGeneratedHtmlId({ prefix: 'dayFieldHint' });
  // EUI 124 gives the input of the calendar an English `aria-label` and has no prop for it. A
  // `customInput` moves the focus into the calendar at once, so the user cannot type a day.
  // `aria-labelledby` wins over `aria-label`. EuiDatePicker passes these three props to
  // react-datepicker, but its type leaves them out. `defaultInputProps` replaces `compressed` and
  // `fullWidth` of the input too.
  const germanNames: object = {
    previousMonthButtonLabel: 'Vorheriger Monat',
    nextMonthButtonLabel: 'Nächster Monat',
    defaultInputProps: { compressed: true, fullWidth: true, 'aria-labelledby': labelId, 'aria-describedby': hintId },
  };
  return (
    <>
      <EuiFormRow label={<span id={labelId}>{label}</span>} fullWidth>
        <EuiDatePicker
          {...limits}
          {...germanNames}
          selected={day === null ? null : toMoment(day)}
          onChange={(value) => onChange(value === null ? null : value.format(ISO_DAY))}
          openToDate={day === null ? toMoment(openTo) : undefined}
          dateFormat={DAY_FORMATS}
          // A part of a day is no day: without it, "1" is the first day of the running month.
          strictParsing
          // The buttons of the months only show a month. They do not select a day.
          adjustDateOnChange={false}
          locale={CALENDAR_LOCALE}
          placeholder="TT.MM.JJJJ"
          compressed
          fullWidth
        />
      </EuiFormRow>
      <EuiScreenReaderOnly>
        <p id={hintId}>{CALENDAR_HINT}</p>
      </EuiScreenReaderOnly>
    </>
  );
}

/** The fields "Erster Monat" and "Letzter Monat". They offer the months of the rows and of the range. */
function MonthFields({ range, dates, onChange }: RangeFieldsProps) {
  const from = range.from?.slice(0, 7) ?? '';
  const to = range.to?.slice(0, 7) ?? '';
  const months = [...new Set([...dates.map((date) => date.slice(0, 7)), from, to])].filter((month) => month !== '').sort();
  const options = [{ value: '', text: OPEN_END }, ...months.map((month) => ({ value: month, text: formatMonth(month) }))];
  return (
    <EuiFlexGroup gutterSize="s" responsive={false}>
      <EuiFlexItem>
        <EuiFormRow label={FIRST_MONTH_LABEL} fullWidth>
          <EuiSelect
            compressed
            fullWidth
            options={options}
            value={from}
            onChange={({ target: { value } }) => onChange(withFirst(range, value === '' ? null : firstDayOf(value), 'month'))}
          />
        </EuiFormRow>
      </EuiFlexItem>
      <EuiFlexItem>
        <EuiFormRow label={LAST_MONTH_LABEL} fullWidth>
          <EuiSelect
            compressed
            fullWidth
            options={options}
            value={to}
            onChange={({ target: { value } }) => onChange(withLast(range, value === '' ? null : lastDayOf(value), 'month'))}
          />
        </EuiFormRow>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}
