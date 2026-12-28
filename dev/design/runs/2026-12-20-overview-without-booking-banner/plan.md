# Plan: Show the page "Übersicht" without the banner of the last booking

## 1. Goal

- End user: a person of the target group "Private" who looks at the budget of the household.
- Time of the end user: 1 to 2 minutes, some times each week.
- Primary goal: see the booked amounts against the budget, without a banner above the content.
- Secondary goals: know up to which day the book has bookings; learn how to bring the values up
  to date, when the end user asks for it.

## 2. Pattern and base

- Pattern: PT-16 (grouped table for a period), with a change of item 2 of its structure. The new
  element follows H-7 to H-10 (concept for one setting: information icon with a popover).
- Base in the code: `BudgetLayout` in `plugin/ui/src/budget/OverviewPage.tsx` — adapt.
  `TermsPopover` in `plugin/ui/src/grid/MonthGrid.tsx` — model for the popover. A component for
  the information icon with a popover — build new.
- Data source: no new data. `lastBookedDay(data.books)` and `daysSinceLastBooking()` of
  `plugin/ui/src/budget/model.ts`.

## 3. Layout

Both pages ("Übersicht", "Forecast"), from top to bottom:

1. Page header: the title; below it one row with the sentence "Gebucht bis 07.12.2026." and,
   directly after it, the information icon; the period control on the right side (PG-1).
2. "Forecast" only: the block "Grundlage: dein aktiver Plan".
3. The callouts of the plan ("Dein Plan gilt ab …", "Kein Plan aktiv"), as today.
4. Search and filters, chart, tables, as today.

The callout "Letzte Buchung vor n Tagen" is gone. The information icon shows only when the date of
today is later than the last booked day. A click on the icon opens a popover below the icon
(`anchorPosition="downLeft"`) with a title and 2 paragraphs. A click outside or Escape closes it,
and the focus goes back to the icon.

The page loads its data again without a click after a change of the book (HS-10). An import in
the chat can remove the icon while its popover is open. Then the popover closes with the icon, and
the focus goes to the title of the page (`pageTitleProps` with `tabIndex={-1}`), so that the focus
is not lost (PG-12). A test shows this.

The build looks at both states of the icon (closed, open) in the 4 display modes before the
review (PG-14).

The docs change with the code: `docs/learn.md` (the sentence about the note at the top),
`plugin/ui/README.md`, PT-16 in `dev/design/patterns.md`, the row "Popover (H-7)" of
`dev/design-standard/components.md`, `dev/design/references.md`, ADR 0014 and the new ADR 0457.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Sentence of the page header | Prototype: "Gebucht bis 07.12.2026." (not changed). Proposal after the review (Q10): "Gebucht bis 7. Dezember 2026." | Q11 of ADR 0014, F-8 |
| Accessible name of the icon button | Prototype: "Stand der Buchungen anzeigen". Proposal after the review (Q11): "Letzte Buchung anzeigen" | CR-2, A-2, A-11 |
| Popover title | Prototype: "Stand der Buchungen". Proposal after the review (Q11): "Letzte Buchung" | H-8, L-17, V-11 |
| Popover, paragraph 1 | Prototype: "Die letzte Buchung ist vom 7. Dezember 2026. Das ist 21 Tage her." Proposal after the review (Q12): "Die letzte Buchung ist 21 Tage her." With 1 day: "Die letzte Buchung ist 1 Tag her." | F-7, V-12, H-9, L-15 |
| Popover, paragraph 2 | "Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell." (not changed, `STALE_DATA_TEXT`) | ST-2, E-14, H-10a |
| Primary button | none: the page does not write | ST-2, BU-4 |
| Empty state | not changed | ST-1 |
| Error message | none | — |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| H-1, H-2 | The page shows only the date directly. The age and the import hint open on a click. |
| H-7 | An information icon in the primary color directly after the sentence. A click opens a popover. A click outside closes it. |
| H-8 | The popover has the title "Stand der Buchungen", in sentence case, without a period. |
| H-9, BU-11 | The body has 2 short paragraphs, with full punctuation. |
| H-10a | The fact (paragraph 1) and the recommendation (paragraph 2) are 2 paragraphs. |
| H-10b | The critical fact, the last booked day, stays visible in the page header. |
| A-11 | The icon button opens a popover: it has an accessible name and no tooltip. |
| CR-14, PG-12 | The keyboard reaches the icon button. Enter opens the popover, Escape closes it. |
| CR-4, A-10 | The icon has an accessible name. No color is the only signal. |
| PG-1, BU-4 | The page header keeps the title, one sentence and the period control. No primary action. |
| ST-2 | The import is in the chat: the popover has no button and no footer (H-10). |
| F-7, F-8, F-13 | "21 Tage" with a no-break space and `formatCount()`. A date in running text with `formatLongDate()`. |
| PT-16 (base) | The texts of the popover are in `plugin/ui/src/budget/overview.ts`: a function for paragraph 1 with tests for 1, 6 and 1.234 days. The shared component gets its texts as props. |
| HS-10, PG-12 | The behaviour when the icon goes away with an open popover is in section 3. |
| PG-14 | The build looks at the icon and the popover in the 4 display modes. |
| IM-1, step 4 | The comment at the top of the new component names the EUI pages of section 10 and the rules H-7 to H-10 and A-11. The comment of `OverviewPage.tsx` loses the text about the callout of Q16. |
| E-20 | Old data is not a fact that needs attention: no warning callout and no warning badge. |
| CR-15, IM-1 | The EUI pages of section 10 are read. |
| CR-16, IM-2 | `EuiFlexGroup` with `gutterSize="xs"`, `alignItems="center"` and `responsive={false}`. No custom CSS. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-4 | 0 primary actions in the page header | 1 |
| BU-11 | 2 paragraphs in the popover | 3 |
| BU-9 | not applicable: no tooltip | 39 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| Q16 of ADR 0014, PT-16 item 2 | They ask for an information callout for old data below the page header. | The callout goes away (request of spec #457, variant C). A new ADR replaces Q16. PT-16 changes. |
| EUI page of `EuiButtonIcon` | The page asks for an `EuiToolTip` around each `EuiButtonIcon`. A-11 gives a button that opens a popover no tooltip. | No decision necessary: the rule of the standard applies (IM-1). |
| Gap | H-7 says "directly after the setting". The standards have no rule for an information icon after a sentence of the page header. | Accepted with variant C. Spec #450 can write the rule. |
| Gap | No pattern of the catalog describes the information icon with a popover. | Open: section 9, Q9. |
| F-8 | The sentence of the page header writes the date as "07.12.2026" in running text. F-8 asks for "7. Dezember 2026". "Kennzahlen" and "Jahresbericht" write "Buchungen bis 7. Dezember 2026.". | Open: section 9, Q10. |
| Glossary, ST-2 | The glossary gives "übernehmen" for "import". ST-2 and paragraph 2 write "Importiere im Chat einen Kontoauszug". | No decision in this spec: the text is not changed and follows ST-2. A gap for spec #450 or a finding. |

## 8. Prototype

- Needed: yes, UI. The developer asked for it: "create a proto for approval".
- Branch: `proto/2026-12-20-overview-without-booking-banner`
- Variants:
  - A (`?variant=A`): the state of today, with the callout.
  - B (no parameter): no callout, no icon. The page header has only "Gebucht bis (date).".
  - C (`?variant=C`): no callout. An information icon after "Gebucht bis (date)." opens the
    popover "Stand der Buchungen".

## 9. Decisions

Filled in step 5 (grilling) and step 6 (selected variant).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| Q1 | Which variant? | Variant C: the callout goes away, an information icon with a popover gives the age of the data and the import hint. Developer: "Select variant C". | H-7 to H-9 |
| Q2 | When does the icon show? | Only when the date of today is later than the last booked day, as the callout today. No other threshold. | H-1, E-20 |
| Q3 | Which texts? | The texts of section 4. | H-8, H-9, F-7, F-8 |
| Q4 | Does the spec wait for spec #450? | No: "proceed". Spec #450 can change the pattern for all pages later. | — |
| Q5 | Does "Forecast" change too? | Yes: both pages use `BudgetLayout`. The line "Gebucht bis (date)" of the chart stays. Recommended, the developer must confirm. | PT-16 |
| Q6 | Do other pages change? | No. "Kennzahlen", "Jahresbericht" and "Allgemein" stay as they are. Recommended, the developer must confirm. | — |
| Q7 | Overlap with the specs #453 and #454 (`OverviewPage.tsx`)? | "proceed" for both. Recommended, the developer must confirm. | — |
| Q8 | How is the decision recorded? | A new ADR 0457 replaces Q16 of ADR 0014. The section "Old data" of ADR 0014 gets a note with a link. Recommended, the developer must confirm. | — |
| Q9 | Where does the code of the icon with the popover live? | A new shared component `InfoPopover` in `plugin/ui/src/help/InfoPopover.tsx`, with a section in `plugin/ui/README.md` and a longer row "Popover (H-7)" in `components.md`. No new pattern in the catalog: spec #450 decides the help patterns. Recommended, the developer must confirm. | CR-16, IM-1 |
| Q10 | Does the sentence of the page header change to "Gebucht bis 7. Dezember 2026."? | Recommended: yes, on both pages (review finding R2). The developer must confirm. | F-8, V-11 |
| Q11 | Title and accessible name without the word "Stand"? | Recommended: title "Letzte Buchung", accessible name "Letzte Buchung anzeigen" (review finding R8: the glossary uses "Stand" for a commit). The developer must confirm. | H-8, L-17, V-11 |
| Q12 | Paragraph 1 without the date? | Recommended: "Die letzte Buchung ist 21 Tage her." (review finding R3: the date is directly next to the icon). The developer must confirm. | V-8, V-12, H-1 |

## 10. EUI pages

The EUI page of each component of the design (CR-15, IM-1). Paths are under
`https://eui.elastic.co/docs/`.

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| Help content (pattern) | `patterns/help-content/` | — | Information icon in the primary color directly after the setting. Popover on click. Header required. Body of 2 to 3 short paragraphs. |
| `EuiPopover`, `EuiPopoverTitle` | `components/containers/popover/` | `button`, `isOpen`, `closePopover`, `anchorPosition="downLeft"`, `aria-labelledby` | The trigger accepts the keyboard focus. A click opens the popover, not hover and not focus. |
| `EuiButtonIcon` | `components/navigation/buttons/button/` | `iconType="info"`, `color="primary"`, `aria-label`, `onClick` | "Do: Use icon buttons for universal actions that are easy to understand." No `EuiToolTip`: A-11. |
| `EuiFlexGroup`, `EuiFlexItem` | `components/layout/flex/` (read 2026-12-28) | `gutterSize="xs"`, `alignItems="center"`, `responsive={false}`, `grow={false}` | "EuiFlexGroup is useful for single row layouts and for quick alignment of items." "EuiFlexItem should be used as a direct child." The prop `component="span"` lets flex items sit in a paragraph. It does not help here: the anchor of `EuiPopover` is a `div`. No "Do" and "Don't" items. |
| `EuiText` | `components/display/text/` (read 2026-12-28) | `size="s"` in the popover, with `<p>` as direct children | "All your XHTML elements should be direct descendants of EuiText." "Avoid nesting React components which would break their styling." So the popover and the icon are not inside an `EuiText`. |
| `EuiPageTemplate.Header` | `components/layout/page-header/` (read 2026-12-28) | `pageTitle`, `pageTitleProps`, `rightSideItems`, `children` | "Any combination of pageTitle, description, tabs, or any children will adjust the layout as needed." The description "will never extend beneath the right side content". So the `children` are a supported place for the row with the sentence and the icon. The page has no "Do" and "Don't" items. |
