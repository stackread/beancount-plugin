// `PeriodControl` (FL-8, PT-16, V2 of spec #132): the control of a period of whole months. A button
// shows the period as text. It opens a popover with the ranges of the page and the fields "Erster
// Monat" and "Letzter Monat". A page puts it into its page header (PG-1) and gives it its ranges
// and its limits: "Budget > Übersicht" uses `actualRanges()` (period.ts).
// EUI pages (read December 2026, CR-15, IM-1 row "Period (FL-8)"):
// - components/containers/popover/: a popover holds a short task behind a button; `ownFocus`
//   (default) keeps the Tab focus inside; `aria-labelledby` takes the id of the `EuiPopoverTitle`;
//   `panelPaddingSize` also sets the padding of the title; work in a popover is saved at once.
// - components/navigation/buttons/button/: `EuiButtonEmpty` is the button of a low-prominence
//   action; `iconType`, `iconSide`, `buttonRef`.
// The pages of the list of the ranges and of the month fields are at the top of src/list/RangeParts.tsx.
// Rules: FL-8 (one control, the period as text, the ranges, the two month fields that offer only
// the months that the page can show), CR-4 and A-10 (the selected range has a check icon and
// `aria-current`, not only a color), F-9 and F-10 (month names and the period through format.ts),
// CR-1 and CR-2 (German text; the name of the button is a verb and a noun), PG-12 (Tab, Enter,
// Space and Escape; after the selection of a range the focus is on the button; after a change of a
// month field the focus stays in that field).
import { EuiButtonEmpty, EuiHorizontalRule, EuiPopover, EuiPopoverTitle, useGeneratedHtmlId } from '@elastic/eui';
import { MonthFields, PERIOD_TITLE, RangeList, useMarkedRange, useRangePopover } from '../list/RangeParts';
import type { Period } from './model';
import { periodText } from './overview';
import { fieldMonths, samePeriod, withFirstMonth, withLastMonth, type PeriodLimits, type PeriodRange } from './period';

export interface PeriodControlProps extends PeriodLimits {
  /** The selected period. */
  period: Period;
  /** The ranges of the popover, in their order. */
  ranges: PeriodRange[];
  /** Called with the new period after the selection of a range or a change of a month field. */
  onChange: (period: Period) => void;
}

/** The control of a period of whole months (FL-8). Put it into `rightSideItems` of the page header. */
export function PeriodControl({ period, ranges, first, last, onChange }: PeriodControlProps) {
  const { isOpen, setIsOpen, button, closeAndFocus } = useRangePopover();
  const titleId = useGeneratedHtmlId({ prefix: 'periodControlTitle' });
  const [markedId, markRange] = useMarkedRange(ranges, (range) => samePeriod(range.period, period));
  const months = fieldMonths(period, { first, last });
  const text = periodText(period);

  return (
    <EuiPopover
      isOpen={isOpen}
      closePopover={() => setIsOpen(false)}
      anchorPosition="downRight"
      panelPaddingSize="s"
      aria-labelledby={titleId}
      button={
        <EuiButtonEmpty
          buttonRef={button}
          iconType="calendar"
          iconSide="left"
          onClick={() => setIsOpen((open) => !open)}
          aria-label={`${PERIOD_TITLE}, ${text}`}
          data-test-subj="periodControlButton"
        >
          {text}
        </EuiButtonEmpty>
      }
    >
      <EuiPopoverTitle id={titleId}>{PERIOD_TITLE}</EuiPopoverTitle>
      <div style={{ width: '18em' }} /* ui-standard-ignore: IM-2 c: the ranges and the two month fields of the period need 18em */>
        <RangeList
          ranges={ranges}
          markedId={markedId}
          onSelect={(range) => {
            markRange(range.id);
            closeAndFocus();
            onChange(range.period);
          }}
        />
        <EuiHorizontalRule margin="s" />
        <MonthFields
          from={period.from}
          to={period.to}
          months={months}
          onChange={(end, month) => {
            if (month !== null) onChange(end === 'from' ? withFirstMonth(period, month) : withLastMonth(period, month));
          }}
        />
      </div>
    </EuiPopover>
  );
}
