# Research: Show the page "Übersicht" without the banner of the last booking

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Where does the callout of old data show? | `BudgetLayout` in `plugin/ui/src/budget/OverviewPage.tsx`: an `EuiCallOut` with `iconType="clock"` and `data-test-subj="overviewStaleData"` when `staleDays > 0`. "Übersicht" (`OverviewView`) and "Forecast" (`ForecastView`) use the layout. | adapt | The callout goes away on both pages. |
| Which texts and functions belong to the callout? | `staleDataTitle()` and `STALE_DATA_TEXT` in `plugin/ui/src/budget/overview.ts`; `daysSinceLastBooking()` in `plugin/ui/src/budget/model.ts`; the prop `today` of both pages. | adapt | `staleDataTitle()` goes away. `STALE_DATA_TEXT`, `daysSinceLastBooking()` and `today` stay: the popover uses them. |
| Where does the page tell the last booked day today? | Page header of both pages: "Gebucht bis 07.12.2026." (Q11 of ADR 0014). Text line of the chart of "Übersicht": "Dezember 2026 ist erst bis 07.12.2026 gebucht." (`overviewChart.ts`). Chart of "Forecast": the line "Gebucht bis 07.12.2026". | reuse | The fact stays visible without a click (H-2, H-10b). |
| Do other pages show the age of the data? | No. "Kennzahlen" (`KennzahlenPage.tsx`) and "Jahresbericht" (`ReportPage.tsx`) show "Buchungen bis (date)." in the page header. "Allgemein" shows the fact "Letzte Buchung". No page has a callout or a count of days. | reuse | No change on these pages. |
| Where does the hint to the import stay? | The empty state "Keine Buchungen in diesem Zeitraum" of both pages ends with "Importiere im Chat einen Kontoauszug." for the running year (ST-2). | reuse | The empty state does not change. |
| Which help pattern fits the age of the data and the import hint? | EUI page `patterns/help-content/`, read in a browser on 2026-12-21. "Short definitions": a question-mark icon with a tooltip, for the definition of a term. "Concepts, for a specific setting or group": an information icon in the primary color directly after the setting, a popover on click, with a header and 2 to 3 short paragraphs. Rules H-4 to H-6 and H-7 to H-10 of `dev/language-standard/help.md` say the same. | build new | The content is a fact with a recommendation, not a definition of a term: H-7. |
| Does the UI have an information icon with a popover? | No. `EuiPopover` with `EuiPopoverTitle` is in `PeriodControl.tsx`, `AppFrame.tsx` and `TermsPopover` of `MonthGrid.tsx` (a text link, H-25). `EuiIconTip` is only in `MonthGrid.tsx`. The row "Popover (H-7)" of `dev/design-standard/components.md` names `EuiPopover`, opened by an icon with `type="info"`. | build new | The first use of H-7. Model for the code: `TermsPopover`. |
| Which icon name does EUI 124 have? | `plugin/ui/node_modules/@elastic/eui/es/components/icon/assets/info.js` exists. No file for `iInCircle`. The prototype with `iInCircle` showed an empty button. | reuse | `iconType="info"`. |
| Can the page header hold the popover in `description`? | `EuiPageTemplate.Header` puts `description` into a `<p>`. A popover in it gives the React warning "validateDOMNesting: div cannot appear as a descendant of p" (prototype, first try). The `children` of the header show below the title at the same place. | adapt | The build puts the sentence and the icon into the `children`, or finds a prop of the header that gives valid HTML. |
| Does a different branch change the callout? | `git branch -a` on 2026-12-20: `proto/2026-12-20-budget-status-source` (spec #453), `proto/2026-12-20-overview-month-tabs` (spec #454), `proto/2026-12-20-account-balance-over-time` (spec #456), `spec/48-testbuch-for-each-target-group`. Not read line by line. The specs #450, #453 and #454 name `OverviewPage.tsx` in "Touches". | — | Overlap: decision of the developer (plan, section 9). |
| Other products | Not searched. The decision is between two help patterns of EUI, the base of both standards. | — | The EUI page answers the question. |

## EUI pages read (CR-15)

| Component | Page | Props and items that the design uses |
| --- | --- | --- |
| Help content (pattern) | `patterns/help-content/` | "Information icon with the primary color directly following the setting to explain. On click, a popover appears." Header required, sentence case, no punctuation. Body: 2 to 3 short paragraphs, full punctuation, beginners. Footer optional. |
| `EuiPopover`, `EuiPopoverTitle` | `components/containers/popover/` | `button`, `isOpen`, `closePopover`, `anchorPosition="downLeft"`, `aria-labelledby` with the id of the title. "Popover triggers must be anchored to elements that accept keyboard focus." "Popovers must not be activated by hover or focus events." |
| `EuiButtonIcon` | `components/navigation/buttons/button/` | `iconType`, `color="primary"`, `aria-label` (required), `onClick`. "Do: Use icon buttons for universal actions that are easy to understand." The page asks for an `EuiToolTip` around each `EuiButtonIcon`. Rule A-11 of the language standard makes an exception for a button that opens a popover: the tooltip moves the anchor. The rule of the standard applies (IM-1). |
| `EuiPageTemplate.Header` | `components/layout/page-header/` | Read 2026-12-28. "Any combination of pageTitle, description, tabs, or any children will adjust the layout as needed." Props: `pageTitle`, `pageTitleProps`, `description`, `rightSideItems`, `children`. No "Do" and "Don't" items. |
| `EuiFlexGroup`, `EuiFlexItem` | `components/layout/flex/` | Read 2026-12-28. A group for a single row and quick alignment. `component="span"` for items in a paragraph. |
| `EuiText` | `components/display/text/` | Read 2026-12-28. Only raw HTML elements as direct children. No React components inside. |

## New references

Add each new external finding to the reference catalog of the config too.

- `https://eui.elastic.co/docs/patterns/help-content/`, read 2026-12-21 in a browser (an automated
  fetch gives only the introduction): the full text of the page agrees with H-1 to H-27. The
  information icon with a popover is the pattern for a concept of one setting or group. Proposed
  ID: REF-E18. The first ticket adds the entry to `dev/design/references.md` and gives it a free ID.
