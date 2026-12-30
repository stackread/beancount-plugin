// PROTOTYPE of spec #451 (branch proto/2026-12-20-table-date-range). Do not copy into main.
// The parts of the standard search toolbar of each table (round 2 of the grilling, Q7 to Q13):
//   - `DateControl`: one button with a popover. The predefined ranges, then two day fields for a
//     column of days, or the fields "Erster Monat" and "Letzter Monat" for a column of months (Q9).
//   - `dataFilters`: a filter for each column with a fixed set of values (Q12).
//   - `ResetFilters`: "Filter zurücksetzen" at the right end of the count line (Q11).
//   - `toolbarLayout` and `ProtoVariantBar`: the layout variant of the address,
//     `/?leiste=A|B|C#konten/journal`. `?variant=A|B` stays the variant of the suggestions (#458).
// EUI pages (read 2026-12-20, CR-15, IM-1):
//   components/forms/date-and-time/date-picker-range/ (startDateControl, endDateControl; set
//     minDate and maxDate from the two dates)
//   components/forms/date-and-time/date-picker/ (selected and onChange with moment objects,
//     dateFormat, locale; date only is the default)
//   components/forms/search-and-filter/filter-group/ (EuiFilterButton with hasActiveFilters and
//     isSelected as the button of a popover)
//   components/forms/selection/basic-select/ (EuiSelect: options, value, onChange, compressed)
//   components/containers/popover/, components/display/list-group/ (as PeriodControl.tsx)
// Rules: H-34 and FL-9 (a control changes only the condition of its field; a typed condition
// marks the control), F-8 to F-10 (dates, month names, ranges), FL-8 (the words of the ranges),
// CR-4 (check icon at the selected range), CR-1 (German text), IM-2 (EUI props only).
import { useMemo, useState, type ReactNode } from 'react';
import {
  EuiBottomBar,
  EuiButtonEmpty,
  EuiDatePicker,
  EuiDatePickerRange,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiHorizontalRule,
  EuiLink,
  EuiListGroup,
  EuiListGroupItem,
  EuiPopover,
  EuiPopoverTitle,
  EuiSelect,
  EuiText,
  useGeneratedHtmlId,
} from '@elastic/eui';
import moment, { type Moment } from 'moment';
// The ESM file of the locale: it registers "de-at" on the moment instance that Vite gives EUI.
// The file `moment/locale/de-at` registers it on a second instance, and the calendar stays English.
import 'moment/dist/locale/de-at';
import { formatMonth } from '../format';
import {
  comingRanges,
  dayRanges,
  firstDayOf,
  formatDayRange,
  formatMonthRangeText,
  lastDayOf,
  monthsBetween,
  readDateRange,
  sameRange,
  writeDateRange,
  type DateUnit,
  type DayRange,
} from './dateRange';
import type { QueryField } from './querySyntax';
import type { ListFilter, SearchSchema } from './types';

const LOCALE = 'de-at';
const DAY_FORMAT = 'DD.MM.YYYY';
const ISO = 'YYYY-MM-DD';

export const DATE_TITLE = 'Zeitraum auswählen';
export const FIRST_DAY_LABEL = 'Erster Tag';
export const LAST_DAY_LABEL = 'Letzter Tag';
export const FIRST_MONTH_LABEL = 'Erster Monat';
export const LAST_MONTH_LABEL = 'Letzter Monat';
export const RESET_DATE_LABEL = 'Zeitraum zurücksetzen';
const RESET_FILTERS_LABEL = 'Filter zurücksetzen';

// ---- Layout variant ----

export type ToolbarLayout = 'A' | 'B' | 'C';

/** The layout of the address: `/?leiste=B#konten/journal`. */
export function toolbarLayout(): ToolbarLayout {
  const value = new URLSearchParams(window.location.search).get('leiste')?.toUpperCase();
  return value === 'B' || value === 'C' ? value : 'A';
}

// ---- Date field of a table ----

export interface DateColumn<T> {
  field: QueryField<T>;
  unit: DateUnit;
  /** The title of the column: the label of the button without a range. */
  label: string;
}

/** The first column of days or of months of the table, with its field of the search syntax. */
export function dateColumn<T>(schema: SearchSchema<T>, fields: Array<QueryField<T>>): DateColumn<T> | undefined {
  for (const column of schema.columns) {
    if (column.type !== 'date' && column.type !== 'month') continue;
    const field = fields.find((candidate) => candidate.field === column.field && candidate.kind === 'date');
    if (field) return { field, unit: column.type === 'month' ? 'month' : 'day', label: column.name };
  }
  return undefined;
}

// ---- Filters from the data (Q12) ----

/** The most distinct values of a column that gets a filter button. */
const MAX_FILTER_VALUES = 12;

/**
 * The filters of a table: the filters of its configuration, then one filter for each other text
 * or status column with 2 to 12 distinct values that repeat in the rows. A column of free text
 * (a payee, a description) has more values and gets no button.
 */
export function dataFilters<T>(schema: SearchSchema<T>, fields: Array<QueryField<T>>, items: T[]): Array<ListFilter<T>> {
  const declared = schema.filters ?? [];
  const found: Array<ListFilter<T>> = [];
  for (const column of schema.columns) {
    if (column.type !== 'text' && column.type !== 'status') continue;
    if (declared.some((filter) => filter.field === column.field)) continue;
    if (!fields.some((field) => field.field === column.field && field.kind === 'string')) continue;
    const values = new Set(items.map((item) => String(item[column.field] ?? '')).filter((value) => value !== ''));
    if (values.size < 2 || values.size > MAX_FILTER_VALUES || items.length < values.size * 2) continue;
    found.push({ field: column.field, label: column.name });
  }
  return [...declared, ...found];
}

// ---- Date control (Q9) ----

export interface DateControlProps<T> {
  search: string;
  fields: Array<QueryField<T>>;
  column: DateColumn<T>;
  /** All rows of the table: the first and the last day of the fields. */
  items: T[];
  changeSearch: (text: string) => void;
}

interface Limits {
  first: string;
  last: string;
  /** True when most rows are after today: planned payments, next dates. */
  isComing: boolean;
}

/** The first and the last day of the rows. A month "2026-11" counts as its first and last day. */
function useLimits<T>(items: T[], field: QueryField<T>): Limits {
  return useMemo(() => {
    const values = items.map((item) => String(field.valueOf(item) ?? '')).filter((value) => /^\d{4}-\d{2}(-\d{2})?$/.test(value));
    const today = moment().format(ISO);
    if (values.length === 0) return { first: today, last: today, isComing: false };
    const first = values.reduce((a, b) => (a < b ? a : b));
    const last = values.reduce((a, b) => (a > b ? a : b));
    const coming = values.filter((value) => value.slice(0, 7) >= today.slice(0, 7)).length;
    return {
      first: first.length === 7 ? firstDayOf(first) : first,
      last: last.length === 7 ? lastDayOf(last) : last,
      isComing: coming * 2 > values.length && last.slice(0, 7) > today.slice(0, 7),
    };
  }, [items, field]);
}

const toMoment = (day: string | null): Moment | null => (day === null ? null : moment(day, ISO));
const toDay = (value: Moment | null): string | null => (value && value.isValid() ? value.format(ISO) : null);

/** The two day fields (EuiDatePickerRange). A first day after the last day moves the other end. */
function DayFields({ range, limits, onChange }: { range: DayRange; limits: Limits; onChange: (range: DayRange) => void }) {
  const start = toMoment(range.from);
  const end = toMoment(range.to);
  return (
    <EuiFormRow label={`${FIRST_DAY_LABEL} und ${LAST_DAY_LABEL}`} fullWidth>
      <EuiDatePickerRange
        compressed
        fullWidth
        startDateControl={
          <EuiDatePicker
            selected={start}
            onChange={(value) => {
              const from = toDay(value);
              onChange({ from, to: from !== null && range.to !== null && from > range.to ? from : range.to });
            }}
            startDate={start}
            endDate={end}
            minDate={moment(limits.first, ISO)}
            maxDate={moment(limits.last, ISO)}
            dateFormat={DAY_FORMAT}
            locale={LOCALE}
            aria-label={FIRST_DAY_LABEL}
          />
        }
        endDateControl={
          <EuiDatePicker
            selected={end}
            onChange={(value) => {
              const to = toDay(value);
              onChange({ from: to !== null && range.from !== null && to < range.from ? to : range.from, to });
            }}
            startDate={start}
            endDate={end}
            minDate={moment(limits.first, ISO)}
            maxDate={moment(limits.last, ISO)}
            dateFormat={DAY_FORMAT}
            locale={LOCALE}
            aria-label={LAST_DAY_LABEL}
          />
        }
      />
    </EuiFormRow>
  );
}

/** The fields "Erster Monat" and "Letzter Monat". They offer the months that the rows have. */
function MonthFields({ range, limits, onChange }: { range: DayRange; limits: Limits; onChange: (range: DayRange) => void }) {
  const months = monthsBetween(limits.first, limits.last);
  const options = [{ value: '', text: 'Alle' }, ...months.map((month) => ({ value: month, text: formatMonth(month) }))];
  const from = range.from?.slice(0, 7) ?? '';
  const to = range.to?.slice(0, 7) ?? '';
  return (
    <EuiFlexGroup gutterSize="s" responsive={false}>
      <EuiFlexItem>
        <EuiFormRow label={FIRST_MONTH_LABEL} fullWidth>
          <EuiSelect
            compressed
            fullWidth
            options={options}
            value={from}
            onChange={(event) => {
              const month = event.target.value;
              onChange({
                from: month === '' ? null : firstDayOf(month),
                to: month !== '' && to !== '' && month > to ? lastDayOf(month) : range.to,
              });
            }}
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
            onChange={(event) => {
              const month = event.target.value;
              onChange({
                from: month !== '' && from !== '' && month < from ? firstDayOf(month) : range.from,
                to: month === '' ? null : lastDayOf(month),
              });
            }}
          />
        </EuiFormRow>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}

/**
 * The date control of a table: a filter button with the title of the date column, or the range as
 * text. Its popover has the predefined ranges, the two fields of the unit of the column and
 * "Zeitraum zurücksetzen". Each change writes only the conditions of the date field (H-34).
 */
export function DateControl<T>({ search, fields, column, items, changeSearch }: DateControlProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useGeneratedHtmlId({ prefix: 'dateControlTitle' });
  const { field, unit } = column;
  const limits = useLimits(items, field);
  const range = readDateRange(search, fields, field);
  const text = unit === 'month' ? formatMonthRangeText(range) : formatDayRange(range);
  const change = (next: DayRange) => changeSearch(writeDateRange(search, fields, field, next, unit));
  // Past ranges end at the last day of the rows; coming ranges start at the month of today.
  const ranges = limits.isComing ? comingRanges(moment().format(ISO)) : dayRanges(limits.last);
  return (
    <EuiFilterGroup>
      <EuiPopover
        isOpen={isOpen}
        closePopover={() => setIsOpen(false)}
        panelPaddingSize="s"
        aria-labelledby={titleId}
        button={
          <EuiFilterButton
            iconType="calendar"
            iconSide="left"
            onClick={() => setIsOpen((open) => !open)}
            isSelected={isOpen}
            hasActiveFilters={text !== null}
            aria-label={text === null ? `${DATE_TITLE}, ${column.label}` : `${DATE_TITLE}, ${column.label}: ${text}`}
          >
            {text ?? column.label}
          </EuiFilterButton>
        }
      >
        <EuiPopoverTitle id={titleId}>{DATE_TITLE}</EuiPopoverTitle>
        <div style={{ width: '22em' }} /* ui-standard-ignore: IM-2 c: the ranges and the two fields of the range need 22em */>
          <EuiListGroup maxWidth={false}>
            {ranges.map((named) => {
              const isSelected = sameRange(named.range, range);
              return (
                <EuiListGroupItem
                  key={named.id}
                  label={named.label}
                  isActive={isSelected}
                  iconType={isSelected ? 'check' : 'empty'}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => {
                    setIsOpen(false);
                    change(named.range);
                  }}
                />
              );
            })}
          </EuiListGroup>
          <EuiHorizontalRule margin="s" />
          {unit === 'month' ? (
            <MonthFields range={range} limits={limits} onChange={change} />
          ) : (
            <DayFields range={range} limits={limits} onChange={change} />
          )}
          <EuiHorizontalRule margin="s" />
          <EuiFlexGroup justifyContent="flexEnd" gutterSize="none" responsive={false}>
            <EuiFlexItem grow={false}>
              <EuiButtonEmpty
                size="s"
                isDisabled={text === null}
                onClick={() => {
                  setIsOpen(false);
                  change({ from: null, to: null });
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

// ---- "Filter zurücksetzen" at the count line (Q11) ----

/**
 * The count line with "Filter zurücksetzen" at its right end, directly above the table header.
 * The button shows only when the search text is not empty.
 */
export function CountLineWithReset({ count, hasFilter, onReset }: { count: ReactNode; hasFilter: boolean; onReset: () => void }) {
  return (
    <EuiFlexGroup gutterSize="s" alignItems="center" justifyContent="spaceBetween" responsive={false}>
      <EuiFlexItem grow>{count}</EuiFlexItem>
      {hasFilter && (
        <EuiFlexItem grow={false}>
          <EuiButtonEmpty size="xs" iconType="cross" flush="right" onClick={onReset}>
            {RESET_FILTERS_LABEL}
          </EuiButtonEmpty>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
  );
}

// ---- Switch bar of the prototype ----

const LAYOUT_TEXT: Record<ToolbarLayout, string> = {
  A: 'A: eine Zeile',
  B: 'B: Suche oben, Filter darunter',
  C: 'C: ein Knopf „Filter“',
};

/** The switch bar of the prototype at the lower edge. The production build does not show it. */
export function ProtoVariantBar() {
  if (!import.meta.env.DEV) return null;
  const params = new URLSearchParams(window.location.search);
  const layout = toolbarLayout();
  const suggest = params.get('variant') === 'B' ? 'B' : 'A';
  const href = (nextLayout: string, nextSuggest: string) =>
    `${window.location.pathname}?leiste=${nextLayout}&variant=${nextSuggest}${window.location.hash}`;
  const entry = (key: string, text: string, isCurrent: boolean, link: string) => (
    <EuiFlexItem grow={false} key={key}>
      {isCurrent ? (
        <EuiText size="s">
          <strong>{text}</strong>
        </EuiText>
      ) : (
        <EuiLink color="ghost" href={link}>
          {text}
        </EuiLink>
      )}
    </EuiFlexItem>
  );
  return (
    <EuiBottomBar paddingSize="s" position="fixed">
      <EuiFlexGroup gutterSize="l" alignItems="center" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiText size="s">
            <strong>Prototyp #451, Leiste</strong>
          </EuiText>
        </EuiFlexItem>
        {(Object.keys(LAYOUT_TEXT) as ToolbarLayout[]).map((key) => entry(key, LAYOUT_TEXT[key], key === layout, href(key, suggest)))}
        <EuiFlexItem grow={false}>
          <EuiText size="s">
            <strong>Vorschläge</strong>
          </EuiText>
        </EuiFlexItem>
        {entry('sA', 'Liste', suggest === 'A', href(layout, 'A'))}
        {entry('sB', 'Baum', suggest === 'B', href(layout, 'B'))}
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}
