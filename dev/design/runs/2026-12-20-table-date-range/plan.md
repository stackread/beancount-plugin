# Plan: Select a date range next to the search field of each table

Rough plan of step 4. The grilling of step 5 decides the items marked "open (Qn)".

## 1. Goal

- End user: a person of each target group who reads a list of dated entries of the book.
- Time of the end user: some seconds for each look, many times in a session.
- Primary goal: limit the entries of a table to a range of days without the search syntax.
- Secondary goals: see the active range near the table; remove it with one action; keep it on a
  reload.

## 2. Pattern and base

- Pattern: PT-10 (list page), part "Toolbar". PT-0 for the logic part.
- Base in the code:
  - `plugin/ui/src/list/TableToolbar.tsx` — adapt (a place for the date control).
  - `plugin/ui/src/list/querySyntax.ts` — build new (read and write the range of a date field).
  - `plugin/ui/src/list/types.ts` (`SearchSchema`) — adapt (name the date field of the control).
  - `plugin/ui/src/budget/PeriodControl.tsx`, `budget/period.ts` — reuse the shape and the words
    of the ranges.
  - `plugin/ui/src/format.ts` — build new (a range of days, F-10).
  - `plugin/ui/src/i18n.ts` — adapt (the tokens of each new EUI component).
- Data source: the rows of the table in memory. The range is a condition of the search text.

## 3. Layout

Proposal, open (Q2, Q3):

1. Toolbar row, from left to right: slot `controls`, search field with "Suchsyntax anzeigen",
   **date control**, filter buttons, "Filter zurücksetzen", "Spalten auswählen", slot `extra`.
2. The date control is a filter button with a calendar icon. Its label is "Datum", or the range
   as text when a range is set: "01.07.–31.12.2026".
3. The button opens a popover: title "Datum auswählen", the ranges of FL-8 as a list with a
   check icon at the selected one, then the fields "Erster Tag" and "Letzter Tag"
   (`EuiDatePickerRange`), then the action "Datum zurücksetzen".
4. A table without a date field of days shows no date control.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Button without a range | "Datum" | H-28, L-3 |
| Button with a range | "01.07.–31.12.2026"; one end: "ab 01.07.2026", "bis 31.12.2026" | F-8, F-10 |
| Accessible name of the button | "Datum auswählen, 01.07.–31.12.2026" | A-11, CR-2 |
| Popover title | "Datum auswählen" | H-8, CR-2 |
| Ranges | "Dieser Monat", "Letzter Monat", "Dieses Jahr", "Letztes Jahr", "Letzte 12 Monate" | FL-8, V-11 |
| Fields | "Erster Tag", "Letzter Tag" | V-11 (as "Erster Monat", "Letzter Monat") |
| Reset in the popover | "Datum zurücksetzen" | CR-2, FL-9 |
| Empty state after the filter | the existing empty state "no results" with "Filter zurücksetzen" | ST-2, FL-9 |
| Error of a typed date | the existing text of `querySyntax.ts` | H-32, E-12 to E-14 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| TB-13 | The date control is a filter of the data of the table, in the toolbar of PT-10. |
| H-34, FL-9 | The control changes only the date condition of the search text. A typed date condition marks the control. The clear button of the field removes the range. |
| H-30 | The control writes the dates as the view shows them: "07.12.2026". |
| PG-3 | The range is in the parameter `q` of the hash. No new parameter. |
| FL-8 | The page keeps its one period control in the page header. The date control is a filter of one table, not a period of the page. See section 7. |
| F-8, F-10 | Dates as "07.12.2026", a range with an en dash without spaces. |
| F-13 | One shared format function for a range of days in `format.ts`. |
| CR-1, L-1, F-9 | Each text of the calendar is German (Austria): "Jänner". |
| CR-4, A-10 | An active range shows as text on the button, not only as color. The selected range has a check icon. |
| CR-15, IM-1 | Section 10 names the EUI pages. The first ticket adds a row "Range of days" to section 21 of `components.md`. |
| CR-16, IM-2 | EUI components and props only. A width needs the marker of kind c. |
| PG-12, PG-14 | The keyboard reaches each part of the popover. Check in the four display modes. |
| PG-25 | Check the toolbar at 400, 600, 1200 and 2000 px. |
| ST-2 | "No results" keeps the action "Filter zurücksetzen". |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-11 (paragraphs in a popover) | 0 | 3 |
| BU-4 (primary buttons in a group) | 0 | 1 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| FL-8 "one control for the period of a page, in the page header" | "Konten › Kontenplan" has the period control in the header and an entry table with a date. A date control in its toolbar is a second control for time on one page. | open (Q5) |
| FL-8 "Do not use a date picker that selects a day" | The rule is for a page with amounts of a month. A list of entries has days. | open (Q3) |
| ADR 0014, REF-E12 | The ADR rejected `EuiDatePickerRange` and `EuiSuperDatePicker` for a period of months: the calendar selects days, and some texts are English. A range of days needs a calendar of days. The English texts stay a risk. | open (Q2), prototype |
| gap: `components.md` has no row for a range of days | The row "Period (FL-8)" says: read the pages of the date pickers and add a row. | none: the first ticket adds the row |
| gap: no helper owns a `>=` or `<=` clause | H-34 needs it for the control. | none: build new |
| gap: the glossary has no term for the range | The words come from FL-8 and `PeriodControl.tsx`. | none: reuse the words |
| Spec issue: "The EUI page of the super date picker shows it beside a search bar" | This run did not find such a page. | none: fact for the developer |

## 8. Prototype

- Needed: yes, UI. The question is the component and its place in the toolbar.
- Branch: `proto/2026-12-20-table-date-range`
- Variants, open (Q2):
  - A: a filter button with a popover: ranges and `EuiDatePickerRange`.
  - B: `EuiDatePickerRange` inline in the toolbar, without ranges.
  - C: `EuiSuperDatePicker` with German tokens and the ranges of FL-8.
- Page of the prototype: "Konten › Journal" with the demo data. The control shows in each table
  with a column "Datum" of days: also the entry table of "Kontenplan" and "Kommende Zahlungen".
- Files: `plugin/ui/src/list/dateRange.ts` (logic), `plugin/ui/src/list/DateRangeProto.tsx`
  (variants and switch bar), `plugin/ui/src/list/TableToolbar.tsx` (the place in the toolbar).
- URLs: `http://localhost:5173/?variant=A#konten/journal`, `?variant=B`, `?variant=C`.

Results of the check on 2026-12-20 (Chromium, 1440 px, 600 px, 400 px):

- Each variant writes `datum>=01.11.2026 datum<=30.11.2026` into the search text. The hash keeps
  it in `q`. A typed condition marks the control in each variant.
- The calendar is German with the import `moment/dist/locale/de-at`: "März", "Mo" to "So", the
  week starts on Monday. The import `moment/locale/de-at` does not work with Vite: the calendar
  stays English. This removes the reason "English texts" of ADR 0014 for `EuiDatePicker`.
- No variant gives a horizontal overflow of the page at 400 px and 600 px.
- A: the button shows "Datum" or the range "01.03.–15.03.2026". Defect: the calendar opens as a
  second layer over the popover and is wider than it. Defect: the ranges use the last day of the
  rows as the running day; the build takes `today` of the book.
- B: the two fields use about 400 px of the toolbar at 1440 px. "Spalten auswählen" wraps to a
  second row when a range is set. No ranges.
- B, detailed check on 2026-12-21:
  - The control is 400 px wide at each width from 600 px. At 1440 px the search field shrinks
    to 320 px, and to 338 px with a range. At 400 px the control has its own row of 352 px.
  - With a range, "Spalten auswählen" wraps to a second row at 1440 px and at 1200 px. On
    "Kontenplan" the filter buttons wrap too.
  - One end alone works: `datum>=05.12.2026`, `datum<=30.11.2026`. A typed `datum:03.2026` shows
    "01.03.2026" and "31.03.2026" in the fields. Other text of the search stays.
  - The clear button of the search field empties the two fields.
  - Defect: the placeholders "01.01.2026" and "31.12.2026" look like a set range (H-19). On
    "Kontenplan" they do not agree with the period of the page.
  - Defect: a wrong text in a field ("abc") stays in the field without a message (E-17).
  - Defect: the fields have no visible label.
- Each variant (the calendar of `EuiDatePicker`): these accessible names are English and have no
  i18n token in EUI 124: "Press the down key to open a popover containing a calendar." (it
  replaces the `aria-label` of the field), "Previous Month", "Button. Open the month selector.
  Dezember is currently selected.". This is a conflict with CR-1 and PG-12.
- C: the fields cut the dates at 1440 px ("01.01.20…"). The popover keeps the tabs "Relativ" and
  "Jetzt", a list of times of day ("00:00", "00:30") and the quick select "Letzte 15 Minutes".
  Without a range it shows the first and the last day of the rows as if a range was set. The
  ranges use the day of the browser, not the last day of the book.
- Open: one request of variant A gives HTTP 404 in the dev server. The cause is not found. An
  icon request is probable (see finding #444).

### Prototype of the standard toolbar (2026-12-21)

After round 2 the prototype shows the whole toolbar, not the date control alone. The three
variants of the date control are gone: Q9 selected the button with a popover.

- The branch holds the merge of `origin/proto/2026-12-20-search-suggestions` (spec #458): the
  search field with suggestions, `SuggestField.tsx` and `suggestions.ts`.
- Files: `plugin/ui/src/list/ToolbarProto.tsx` (date control for days and months, filters from
  the data, "Filter zurücksetzen" at the count line, switch bar), `plugin/ui/src/list/dateRange.ts`
  (logic), `TableToolbar.tsx` and `ListTable.tsx` (the three layouts and the count line).
- URLs: `http://localhost:5173/?leiste=A#konten/journal`, `?leiste=B`, `?leiste=C`. The parameter
  `variant=A` or `variant=B` selects the list or the tree of the suggestions.
- The requirements of each table and the reason of each layout are in `requirements.md`.
- Not in the prototype: the tables without the shared toolbar today (tree of "Kontenplan",
  "Budget", plan proposal), toggles with a count (R8), one count form (R12).

Results of the check (Chromium, 1440 px, 7 pages × 3 layouts, then 600 px and 400 px):

| Page | A: width of the search field, rows of controls | B | C |
| --- | --- | --- | --- |
| Journal | 616 px, 1 row and the help row | 1143 px, 2 rows and the help row | 730 px, 1 row and the help row |
| Kontenplan, entries | 278 px, 3 rows and the help row | 755 px, 2 rows and the help row | 342 px, 1 row and the help row |
| Unterschiede | 821 px | 1111 px | 821 px |
| Kommende Zahlungen | 372 px | 1111 px | 698 px |
| Daueraufträge | 322 px | 1143 px | 662 px |
| Regeln | 728 px | 1143 px | 842 px |
| Ausgaben (year grid) | 274 px | 801 px | 414 px |

- B is 48 px higher than A and C on each wide table (164 px against 116 px from the search
  field to the table).
- At 600 px and 400 px the three layouts give the same stack. No layout gives a horizontal
  overflow of the page.
- The date control writes `datum>=01.11.2026 datum<=30.11.2026` for days and `monat>=04.2026`
  for months. The button shows "01.11.–30.11.2026" or "ab April 2026".
- "Kommende Zahlungen" and "Daueraufträge" get the ranges "Nächste 3 Monate", "Nächste 6 Monate"
  and "Nächste 12 Monate" (R2). "Daueraufträge" uses the column "Nächster Termin".
- "Filter zurücksetzen" shows at the right end of the count line with a search text, and it
  empties the search text.
- The filters from the data add "Konto (11)" on "Kontenplan", "Kategorie (12)" and "Wiederholung
  (4)" on "Daueraufträge", "Kategorie (12)" and "Empfänger (11)" on "Kommende Zahlungen".
- Defect: "Empfänger" is free text and gets a filter button (R15).
- Defect: "Unterschiede" offers "Letztes Jahr" and "Letzte 12 Monate" for a table of one year (R3).
- Defect: the count line of the year grid has no "Filter zurücksetzen" without a search, and its
  form differs (R12).
- Defect: one request gives HTTP 404 on "Journal" in layout A. The cause is not found.
- `tsc` passes. The UI checker has 0 findings in the 4 changed files.

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 to Q6 | Round 1, for the first scope (a date control for some tables). | Replaced by round 2. The developer widened the scope on 2026-12-21: one standard for the search toolbar of each table. | — |
| Q7 | Which spec owns the toolbar standard? | Spec #451 is the contract owner. Spec #458 (search from suggestions) moves into #451 as tickets. | rule "contract owner" of `spec.md` |
| Q8 | What do #450 and #459 do? | They keep their scope and do not change the toolbar. #451 applies the help pattern that #450 decides for "Suchsyntax anzeigen". #459 builds "IST" with the toolbar as it is after #451. | H-21 |
| Q9 | Which date control? | One filter button with a popover: the predefined ranges, then two day fields for a column of days, or "Erster Monat" and "Letzter Monat" for a column of months. A table without a date column shows no date control. | FL-8, V-11, REF-E12 |
| Q10 | Where is the state of the range? | A condition of the search text: `datum>=01.07.2026 datum<=31.12.2026`, `monat>=07.2026`. No new hash parameter. | H-34, FL-9, PG-3 |
| Q11 | Where is "Filter zurücksetzen"? | At the right end of the count line, directly above the table header. It shows only when the search text is not empty. | TB-2, FL-9 |
| Q12 | Which columns get a filter button? | A column with a fixed set of values: a status, a type, a group, a category. Limit: 12 distinct values. A column with more values is only in the suggestions. | FL-9 |
| Q13 | Which tables? | Each table of a page or a tab, also the tree of "Kontenplan", the tables of "Budget" and the tables of the plan proposal. Sub-tables stay the exception. On a page with a period control, the page period stays and the date control limits only the table. | TB-13; accepted conflict with FL-8 |
| Q14 | Which layout? | Layout A: one row with the search field, the date button and one button for each filter. "Spalten auswählen" is small in its own row above this row, at the right end. Decision of the developer of 2026-12-28, against the recommendation (layout B). | TB-13, R6, R7 |
| Q19 | Which look has the panel of the suggestions? | The EUI default of `EuiInputPopover`: `offset` 2 and 4 round corners. The developer confirmed "the logic and styling of suggest is good". A test with `offset={0}` on 2026-12-28 removed the gap of 2 px and kept the round corners (panel 12 px, field 8 px). No custom CSS. | CR-16, IM-2 |

Results of layout A with the small row (2026-12-28, 1440 px): the search field has 724 px on
"Journal" with a range, 500 px on "Daueraufträge", 550 px on "Kommende Zahlungen", 538 px on the
year grid and 278 px on the entries of "Kontenplan". Each page has one row of controls. The small
row is 24 px high and 4 px above the search field. The prototype puts the link "Begriffe" of the
year grid into the small row too: this is an assumption, not a decision.
Suggestions and syntax reference (2026-12-28). The developer wrote: "#458 was for a suggest
dropdown - what about that? imho we can replace that with suchsyntax anzeigen." Reading of this
run, not confirmed yet (Q18): the list of suggestions replaces the button "Suchsyntax anzeigen"
under the field. The prototype now has no button under the field. The footer of the list has the
link "Suchsyntax anzeigen" (H-21: the reference stays reachable). Results of the check on
"Journal", 1440 px:

- A click into the field opens the list "Felder" with 6 fields and a token for each type.
- `sta` and Enter write `status:`. The list then shows the values "Gebucht" and "Offen". Enter
  writes `status:gebucht ` and the cursor is after it.
- `datum>=` shows one row with the format: "07.12.2026", "Datum, Monat 11.2026 oder Jahr 2026".
- The link in the footer opens the push flyout "Suchsyntax der Einträge".
- The distance from the search field to the table falls from 116 px to 84 px.
- Defect: the list covers the count line and the first rows of the table while the field has
  the focus. It also covers the error line of the field (H-32).
- Not checked: the keyboard path to the link in the footer (PG-12). The focus stays in the field
  while the list is open.
- Conflict: TB-13 and H-21 name the button "Suchsyntax anzeigen" under the field. Spec #450
  does not change the syntax reference (its section "Out of scope"). This spec changes both rules.
- Fact of spec #450 (Q11 there): the links "Begriffe" and "Begriffe anzeigen" go away. The small
  row above the toolbar then holds only "Spalten auswählen".

Open after the prototype of 2026-12-21 (round 3):

- The suggestions: the list or the tree (prototype of spec #458).
- Q12 again: the limit of 12 values gives a button for "Empfänger" (11 values in the demo). The
  limit does not tell a fixed set from free text (R15).
- R3: the ranges of a table of one year.

## 10. EUI pages

Paths are under `https://eui.elastic.co/docs/`. Read on 2026-12-20.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| `EuiDatePickerRange` | `components/forms/date-and-time/date-picker-range/` | `startDateControl`, `endDateControl`, `compressed`, `isInvalid` | Set `minDate` and `maxDate` from the two dates. For suggested ranges the page names `EuiSuperDatePicker`: variant A puts the ranges into its own list, record as a difference. |
| `EuiDatePicker` | `components/forms/date-and-time/date-picker/` | `selected`, `onChange`, `dateFormat="DD.MM.YYYY"`, `locale`, `minDate`, `maxDate`, `startDate`, `endDate` | Do: a short label. Don't: a placeholder as the label. |
| `EuiSuperDatePicker` (variant C) | `components/forms/date-and-time/super-date-picker/` | `start`, `end`, `onTimeChange`, `showUpdateButton={false}`, `commonlyUsedRanges`, `dateFormat`, `locale`, `width`, `compressed` | With `isQuickSelectOnly`, show the period in another place. Parse `end` with `roundUp: true`. |
| `EuiFilterGroup`, `EuiFilterButton` | `components/forms/search-and-filter/filter-group/` | `hasActiveFilters`, `isSelected`, `iconType`, `iconSide` | A filter button with `EuiPopover` is the base of a custom filter. |
| `EuiPopover`, `EuiPopoverTitle` | `components/containers/popover/` | as `PeriodControl.tsx` | — |
| `EuiListGroup`, `EuiListGroupItem` | `components/display/list-group/` | as `PeriodControl.tsx` | — |
| `EuiFormRow` | `components/forms/layouts/row/` | `display="center"`, `label` | Each element beside the search field sits in a row with `display="center"`. |
| `EuiContext` (i18n) | `utilities/i18n/` | `i18n={{ mapping }}` | The app gives each German text. |
