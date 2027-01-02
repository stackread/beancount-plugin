# Pattern catalog

A pattern is a fixed combination of components that solves one frequent design problem (term of
`dev/design-standard.md`). Each pattern here is a general template: it names the structure, the base
in this repository, examples from other products and the rules. Start each design from a
pattern. If no pattern fits, record a new one here after the decision.

The design of each new view and each new element uses this catalog.

## Overview

| ID | Pattern | Use for | Base in the code | Seen in (examples) |
| --- | --- | --- | --- | --- |
| PT-0 | Function without a view | Logic, MCP tool, command | `plugin/mcp/beancount_mcp/server.py`, `plugin/commands/` | — |
| PT-1 | Overview page | Account, period, net worth | `ui/src/report/ReportPage.tsx`, `ui/src/report/balanceChart.ts` | REF-A2 |
| PT-2 | Review list | Proposals, imports, matches | `propose_transactions`, `commit_proposal` | REF-A3, REF-Y2, REF-Y3 |
| PT-3 | Mapping form with preview | Columns of a CSV file | `plugin/mcp/beancount_importers/` | REF-A3, REF-Y1 |
| PT-4 | Planned items with status | Recurring payments, forecast | `ui/src/report/ForecastTab.tsx` | REF-A4, REF-Y5 |
| PT-5 | Rule editor with matches | Categorisation rules | `plugin/mcp/beancount_mcp/rules.py` | REF-A6 |
| PT-6 | Check result and reconciliation | Data checks, balance against the bank | `assess_book`, `bean-check`, `balance` entries | REF-A5, REF-Y4 |
| PT-7 | Grouped table with trend | Spending by payee or category, with a trend and examples | `ui/src/trend/GroupedTrendTable.tsx` | REF-E3 |
| PT-8 | Detail flyout from a list | Details of one transaction, rule, finding or account | `ui/src/detail/DetailFlyout.tsx` | REF-E4 |
| PT-9 | Event detail page with a threshold chart | A budget overrun, a balance under a limit | `ui/src/event/EventDetailPage.tsx`, `ui/src/event/ThresholdChart.tsx` | REF-E5 |
| PT-10 | List page | Each list: transactions, rules, proposals, findings | `ui/src/list/ListTable.tsx`, `ui/src/list/ListPage.tsx` | REF-E6, REF-E7 |
| PT-11 | App frame | The frame of each page: one header, side menu with sections | `ui/src/frame/AppFrame.tsx` | REF-E8, REF-E9 |
| PT-12 | Time chart | Each chart over time: amounts per month against a budget, a balance with a forecast, a value and its average | `ui/src/chart/TimeChart.tsx` | REF-E5 |
| PT-13 | Year grid | A grid of categories × the months of one year: booked amounts, budget and differences, with sums | `ui/src/grid/MonthGrid.tsx` | — |
| PT-14 | Chat with Claude in a page | A task that the end user gives Claude in own words, with the result in the page: a plan for a goal | `ui/src/chat/Chat.tsx`, `ui/src/plan/PlanPages.tsx` | REF-E10, REF-U1 to REF-U5 |
| PT-15 | Facts of one object | Facts of the book that the end user cannot change in the app: name, location, content, user | none yet: spec #136 builds the first page | REF-FV1, REF-A10, REF-E11 |
| PT-16 | Grouped table for a period | An overview page of a period of whole months: the categories by group with the amounts of each month and of the period, in two tabs, with a chart and a search | `ui/src/budget/GroupedPeriodTable.tsx` | REF-A9, REF-Y15, REF-E12 |
| PT-17 | Tree table | A hierarchy of rows with an amount for each row, and optional columns with a number or a date: the chart of accounts with balances | `ui/src/tree/TreeTable.tsx`, `ui/src/tree/SearchTree.tsx` | REF-B5, REF-A11, REF-Y13 |
| PT-18 | Timeline of events | A short list of dated events, the newest first: the `event` directives of the book | `ui/src/konten/EreignissePage.tsx` (spec #133) | REF-B3, REF-E13 |
| PT-19 | Metric grid | Rows of key figures below the chart of an overview page: one value for each card, with a trend or a progress bar, and a click to the page that explains the value | `ui/src/kennzahlen/MetricGrid.tsx` | REF-E17, REF-A12, REF-FD1, REF-LM1 |

PT-7 to PT-14 are reusable components in the package [`ui/`](../../ui/README.md)
(spec #41; PT-12 and PT-13: spec #73).
PT-7 to PT-13 are built. The lists of PT-2, PT-4,
PT-5 and PT-6 use PT-10. PT-14 is built in parts: spec #134 builds it.
Its chat component, the read part of
its pages, the input of the chat (the goal, an answer, a message and the hand-over to Claude) and
the results below the chat are built.
PT-16 is complete: the table, the page, the period control, the search, the chart, the states and
the forecast mode (spec #132), and the tabs with the month table (spec #454).
PT-17 and PT-18 come from spec #133. Both are built.
PT-19 is built in parts: spec #135 builds it for the page "Berichte › Kennzahlen". The component,
the row of the period, the row of the running month and the row "Ausblick" are built.
Spec #450 changes the help of PT-13, PT-16, PT-17 and PT-19. The change is built.
Spec #459 adds the sub-table to PT-8, the filter of a page to PT-10, and the optional columns and
the detail flyout to PT-17. The change is built.
The reference IDs are in [`references.md`](references.md). They show where an earlier run saw the
pattern. They are examples, not a model to copy.

## PT-0: Function without a view

- **Structure:** an MCP tool in `server.py`, a command in `plugin/commands/<name>.md` that calls
  it, and the chat answer that Claude writes from the result.
- **Rules:** the messages of the tool and the text of the command are UI text (a change of text only):
  `text`, `numbers`, `messages`. A tool that changes the book shows the change first and waits for a
  "yes" (server instructions, FL-6).
- **Typical decisions:** Who starts the function (command, scheduled task, other tool)? Does it
  change the book? Which summary does the chat answer give?

## PT-1: Overview page

- **Structure:** page header with title, period (FL-8) and one primary action (PG-1). Row 1: the
  chart that answers the primary goal, full width (B-3, B-4, D-27). Row 2: a card with tabs that
  holds the detail tables (PG-3). Metrics only if they answer a question of B-1 (AP-1, BU-5).
  An overview page of a period that shows categories by group uses PT-16 in place of the card
  with tabs.
- **Base:** `ReportPage.tsx` (one chart at full width, then one card with tabs; the chart follows
  the tab), `balanceChart.ts` (daily balance with forecast, overdraft limit, today),
  `YearGridTab.tsx`, all in `ui/src/report/`.
- **Rules:** `charts`, `pages`, `numbers`, `flows` (empty state, loading), `help` (H-4 and H-4b
  for each special term of a table, a chart or a metric; H-35 for a text line).
- **Typical decisions:** primary goal (balance, spending, plan against actual), period and
  horizon, which tabs, metrics yes or no.

## PT-2: Review list

- **Structure:** a table of proposals with status (new, already in the book, skipped) and the
  reason (PG-11). Selection with a check box (TB-1). Bulk action "Buchungen übernehmen" as the
  primary button (TB-4, S-9). A summary line with the counts. After the action: a toast with the
  count and "Rückgängig machen" (ST-6, FL-1). The list uses PT-10.
- **Base:** `propose_transactions` (proposal with duplicate key, `skipped_as_already_imported`),
  `commit_proposal`. In the chat today; a page would be a new view.
- **Rules:** `pages` (TB, PG), `flows` (FL-1, FL-6, ST-6), `numbers`, `messages`.
- **Typical decisions:** Which statuses? What is a duplicate (key, date tolerance)? Does a
  match with a manual entry keep the amount of the bank?

## PT-3: Mapping form with preview

- **Structure:** steps (FL-5): "Datei auswählen", "Spalten zuordnen", "Vorschau prüfen",
  "Buchungen übernehmen". In the mapping, one select field for each target field (date, payee,
  memo, amount or inflow and outflow), and the interpreted value of the first rows next to it
  (FL-7). Options for frequent problems. The preview is PT-2.
- **Base:** `plugin/mcp/beancount_importers/common.py` (CSV, OFX, QFX), `bank_austria.py`.
- **Rules:** `flows`, `help` (hint text H-16, syntax), `messages` (E-17, P-6 to P-8), `numbers`.
- **Typical decisions:** Does the mapping stay for the next import of the same bank? Which date
  formats? One amount column or two?

## PT-4: Planned items with status

- **Structure:** a list of upcoming payments in date order: date, payee, account, amount, status
  (due, overdue, paid, skipped) and the running balance. A control for the horizon. In the chart of
  PT-1: the forecast as a dashed line. The list uses PT-10.
- **Base:** `ui/src/report/ForecastTab.tsx`, `Schedule` in `ui/src/report/types.ts`,
  `custom "schedule"` entries, REF-B1 (beanahead as model).
- **Rules:** `pages`, `status` (HS for the status), `numbers`, `charts`, `help` (H-4, H-4b: a
  tooltip at each column title with a special term, for example "Kontostand danach").
- **Typical decisions:** Tolerance for amount and date when a real transaction matches a planned
  one. Weekend shift. Who creates the schedules (by hand, proposal from history)? Research the
  values for each request; other products use different tolerances.

## PT-5: Rule editor with matches

- **Structure:** a list of rules (pattern, target account, stage). The editor has the conditions
  and the action, and under them the transactions that match now. Bulk action "Regel anwenden".
  The list of rules and the list of matches use PT-10.
- **Base:** `rules.py` (`custom "rule"` entries), the tools `add_rule`, `list_rules`,
  `remove_rule`, `history.py` (proposal from history).
- **Rules:** `pages`, `flows` (FL-1 for "Regel löschen"), `help`, `messages`.
- **Typical decisions:** Order and priority of rules. Does the product create rules from the
  behavior of the end user?

## PT-6: Check result and reconciliation

- **Structure:** a list of findings by severity (HS-0 to HS-5): title, account, period, the
  value, and an action that repairs it. At the top, a summary with the count for each severity.
  For a reconciliation: the balance of the bank as input, the difference to the book, until the
  difference is 0. The list of findings uses PT-10.
- **Base:** `assess_book` (gaps, unusual entries), `bean-check`, `balance` entries in the book.
- **Rules:** `status`, `messages` (E-18 for a warning about a different part), `flows` (ST-1 for
  "no findings"), `pages`.
- **Typical decisions:** Which checks? How often, and who starts them (command, scheduled task)?
  Where does the result appear (chat, report)? Which severity for which finding?

## PT-7: Grouped table with trend

- **Structure:** one row for each group (payee, category). Columns: the group name, the count or
  the amount (right-aligned, PG-4), a sparkline with 12 values or fewer (C-19, BU-3), the change
  with a sign and a text ("+105 %", "−12 %", "Neu"), the optional status, an expand button. An expanded
  row shows the newest 5 entries of the group. The count line and the pagination come from PT-10
  (CR-9, TB-2, TB-7).
- **Base:** `GroupedTrendTable` in `ui/src/trend/`. It has no table of its own: it is a
  configuration of `ListTable` (PT-10) with the trend columns and an expanded row. Use it as
  [`ui/README.md`](../../ui/README.md#use-groupedtrendtable) tells. Model: REF-E3.
  Demo: `#trend` on the catalog page.
- **Change indicator:** an arrow icon and a text, without color: "+105 %", "−12 %", "±0 %",
  "Neu". The change indicator has no rule yet (spec #41, Q10).
- **Rules:** `charts` (C-18 to C-20), `pages` (TB, PG-4, PG-7), `numbers` (F-2, F-4, F-7), `flows`
  (ST-1 to ST-4).
- **Typical decisions:** Which period does the sparkline show? Does the change compare with the
  last period or with the average? Which column is sorted first?

## PT-8: Detail flyout from a list

- **Structure:** the list stays visible. `EuiFlyout` with `type="push"` (H-11). Header: title,
  date as subtitle, header actions. Tabs, 6 at maximum (BU-6). A row of up to 4 key facts (BU-5).
  A reason sentence with value tokens. A field table. Collapsible related sections. One primary
  action in the footer (S-9).
- **Base:** `DetailFlyout` in `ui/src/detail/`. A list opens it with `linkField` and
  `onOpenItem` of `ListTable` or `ListPage`. A tree opens it with the link of a row (PT-17). Use it as
  [`ui/README.md`](../../ui/README.md#use-detailflyout) tells. Model: REF-E4. Demo:
  `#buchungen` and `#details` on the catalog page.
- **Related sections:** each section is collapsible. The first section is open at first when it
  has entries. Each other section is closed at first.
- **Sub-table:** a related section can hold a sub-table of rows, for example the last 10 bookings
  of an account. The sub-table has no toolbar (the exception of TB-13). The title of the section
  tells the numbers: "Die letzten 10 von 358 Buchungen". A section without a row shows a sentence
  in place of the table. One header action opens the page with all rows. The first use is
  `AccountDetails` in `ui/src/konten/AccountDetails.tsx` (spec #459).
- **No second flyout:** a flyout opens no second flyout. The child flyouts of EUI are beta. So a
  row of a sub-table is text, not a link.
- **Reason sentence:** plain text with value tokens. A value token is a hollow badge; a screen
  reader reads it as plain text. The sentence has no rule yet (spec #41, Q10).
- **Keyboard and focus:** a link in the row, Escape and the close button "Details schließen". The
  focus goes back to the link of the row (PG-12). Details:
  [`ui/README.md`](../../ui/README.md#use-detailflyout).
- **Rules:** `pages` (PG-3, PG-11, S-9), `status` (HS-0 to HS-5), `flows` (FL-1, ST-6),
  `help` (H-11).
- **Typical decisions:** Which key facts? Which tabs? Does the primary action change the book
  (then FL-1)? The reason sentence and the status badge with a menu have no rule yet; describe them
  in the plan.

## PT-9: Event detail page with a threshold chart

- **Structure:** the title is a sentence with the value ("Lebensmittel 18 % über Plan"). A status
  badge and one primary action at maximum in the page header (PG-1, BU-4): none when the user can
  do the action only in the chat. Tabs (PG-3). A grid of facts:
  actual, expected, period, status. A panel with the threshold chart at full width (D-27). Then the
  history panel: a table of the earlier events with the toolbar of PT-10 (TB-13, `TableToolbar`
  and `TableCount`) and the count line "5 Unterschiede", during a search "2 von 5 Unterschieden" (TB-2).
  The threshold band and the marker have a text label (D-36, CR-4).
- **Base:** `EventDetailPage` and `ThresholdChart` in `ui/src/event/`. `ThresholdChart` is a
  configuration of `TimeChart` (PT-12). Use them as
  [`ui/README.md`](../../ui/README.md#use-eventdetailpage-and-thresholdchart) tells.
  Model: REF-E5. Demo: `#ereignis` on the catalog page.
- **Threshold band:** the band starts at the threshold and ends at the top of the value axis. The
  plan is a dark dashed series at the threshold. The marker is a vertical line with a flag and a
  label above the plot. A text line under the chart explains the band and the marker (CR-4, D-36).
  The band has no rule yet (spec #41, Q10).
- **Rules:** `charts` (D-2, D-7, D-31, D-33, D-36), `pages` (PG-1, PG-3), `status` (HS),
  `numbers`, `help` (H-4, H-4b for a term of the grid of facts or of the history table; H-35 for
  the text line under the chart).
- **Typical decisions:** Which event opens the page (budget, balance, check)? Which period does the
  chart show? Which facts go into the grid? The threshold band has no rule yet; describe it in the
  plan.

## PT-10: List page

The base for all lists. The data type sets the content with one configuration object: columns,
filters, statuses and actions.

- **Structure:** `ListPage` has the page header (title, optional description of one sentence,
  actions with one primary button at the right end, CR-8, PG-1), an optional callout, an optional
  metric row and `ListTable`. `ListTable` has, from top to bottom:
  1. Toolbar: a small row with "Spalten auswählen" at the right end, then one row with the search
     field, the date button and the filters (TB-13). The date button offers ranges and two fields
     for the date column of the list (FL-8). A filter is a menu with the count of its options, or a toggle
     for one value with the count of its rows (FL-9). The search field reads the search syntax
     `feld:wert`, for example `empfänger:supermarkt betrag<-50` (H-28 to H-34). The field
     suggests fields, operators and values (H-36). The last entry "Suchsyntax anzeigen" opens the
     syntax reference in a push flyout (H-21).
     `ListPage` and the tabs of the page "Jahresbericht" keep the search text in the URL hash (`#konten/journal?q=…`,
     `#bericht/unterschiede?jahr=2025&q=…`, PG-3; see
     [`ui/README.md`](../../ui/README.md#search-text-in-the-url)).
  2. Count line: "1–25 von 45 Buchungen" (TB-2), or the bulk actions "2 ausgewählt" (TB-4 to TB-6).
     At its right end: "Filter zurücksetzen" when the search text is not empty (FL-9).
  3. Table: check boxes on the left (TB-1), row actions on the right, 2 visible at maximum (PG-10,
     BU-7), 25 rows (CR-9).
  4. Pagination: "Zeilen pro Seite: 25" and the options 10, 25, 50, 100 (TB-7 to TB-9). The
     number of rows is saved in `localStorage` (TB-10).
  5. Empty state in place of the table (ST-1, ST-2).

  A list without any item is a fully empty page: `ListPage` shows only
  `EuiPageTemplate.EmptyPrompt` with the empty state of the first use, without the page header
  and its buttons (ST-3, PG-1, spec #136 R9). An optional callout for the whole list stands
  between the page header and the list (spec #136 Q9), for example "Aus den Buchungen erkannt".

  A tab of a page uses `ListTable` without the page header.

  The toolbar and the count line are one shared part: `TableToolbar`, `useTableSearch` and
  `TableCount` in `ui/src/list/TableToolbar.tsx`. `ListTable` uses them. A table without
  `ListTable`, for example a grid with group rows, uses them with its own `SearchSchema`. Each
  table of a page or a tab has this toolbar (TB-13). The steps are in
  [`ui/README.md`](../../ui/README.md#search-on-a-page-without-listtable).
- **Filter that a page owns:** a filter that also changes a part outside the table, for example
  the chart of the page, is a filter of the page (spec #459). It is a recorded exception to FL-9
  and H-34.
  - The page gives its filter buttons to the prop `pageFilters` of `ListTable` or `TableToolbar`.
    They are the first buttons of the filter row. A page filter looks as the other filter
    buttons: the count of its options, and the count of the selected options when it is active.
  - The filter is not a clause of the search text. The page keeps it in its own parameter of the
    address (PG-3). "Filter zurücksetzen" does not change it.
  - The page shows the active filter near the content, with its own action that removes it, for
    example "Alle Konten anzeigen" beside the heading of the list.
  - `ListTable` shows no toolbar for a list without a row. So the page shows the filter button
    itself above an empty state of the filter.
  - A column of the list with the same label has no menu filter on this page. Its field stays in
    the search syntax.
  - The first use is the filter "Konto" of the page "Ist": `AccountFilter` in
    `ui/src/konten/AccountFilter.tsx`, with the parameter `konto`.
- **Optional parts:** each list can add a trend column (the column type `sparkline`), a change
  column (the column type `change`) and an expanded row (`expandedRow`) in its `ListConfig`. A
  list does not need a second table component for a trend. PT-7 is a list with these three parts.
- **Base:** `ListTable` and `ListPage` in `ui/src/list/`, with one configuration object
  (`ListConfig`) for each data type. The steps are in
  [`ui/README.md`](../../ui/README.md#add-a-list-for-a-new-data-type). Model: the
  structure of REF-E6 and REF-E7, not their code.
- **Rules:** `pages` (TB-1 to TB-13, PG-4 to PG-11, S-9), `flows` (FL-1 to FL-3, FL-9, ST-1 to
  ST-6), `status` (HS-0 to HS-5), `numbers` (F-13), `help` (H-11, H-16, H-20b, H-21, H-22, H-24, H-28 to H-34, H-36), `messages` (E-12 to
  E-14, E-17), `prevention` (P-2, P-6).
- **Typical decisions:** Which columns and which filters? Which date column, with which direction? Which bulk actions? Does the data type
  show the metric row? Show it only if it answers the primary goal of the page (B-1). Each metric
  has its own panel (B-6), 4 at maximum (BU-5). This is an accepted conflict with AP-1.
  Does a delete give a toast with "Rückgängig machen" (the book can undo it) or a confirmation (FL-1, FL-2)?

## PT-11: App frame

Spec #131 changed this pattern.

- **Structure:** one fixed `EuiHeader` with `theme="default"`: the header is white in the light
  mode and has a line below it. Then `EuiPageTemplate` with
  `.Sidebar`, `.Header` and `.Section`, not plain `EuiPage`. No second header row, no
  breadcrumbs, no search for pages in the header, no footer, no hamburger menu (PG-2).
  - **Header, left side:** the logo link "Beancount" with an icon, to the start page. Then a
    vertical line. Then the book button: the name of the open book and a down arrow. The book
    button opens a popover with the title "Haushaltsbücher", the list of books and one sentence
    that tells the chat command for a new book (L-22).
  - **Header, right side, from the right:** the user menu (an avatar), the docs link, the
    changelog link, the language control, the high contrast toggle, the dark or light toggle.
    Each control is an icon button with an accessible name. The user menu and the language
    control open a popover and have no tooltip. Each other control has a tooltip (A-11). The
    label of a toggle names the action (A-12). The two links leave the app (A-13). The docs link is the
    help control of the app (H-12). It is an exception to H-15a: the developer asked for a link
    to the docs pages.
  - **Side menu:** `EuiSideNav` with section labels and links. A section label has an icon and
    is not a link. Each link of each section is always visible: with sections
    that collapse, a page of a different section needs 2 clicks. The current link has `isSelected` and
    `aria-current="page"`: EUI marks it with more than a color (CR-4). The side menu has no visible heading: it has
    `aria-label="Navigation"`, because the header shows the open book.
  - **Content:** the page header with the title (PG-1), then the page. A fully empty page shows
    only a centered empty state (ST-3). A sub-page has the link "Zurück zu (Seite)" above its
    title (PG-2).
  - **Small screens:** the side menu collapses to a button with the text "Menü öffnen". The
    text is "Menü schließen" while the menu is open. Below the breakpoint `m`, the header keeps
    the logo link, the book button and the user menu. The 2 toggles and the 2 links move into
    the user menu as menu items with a text. The user menu shows the language as a text below
    its items.
- **Base:** `AppFrame` in `ui/src/frame/AppFrame.tsx`. The menu comes from a configuration
  object (`MenuConfig` in `ui/src/frame/menu.ts`). The app and the catalog page use the
  same frame. Model: REF-E8, REF-E9.
- **Rules:** `pages` (PG-1, PG-2, PG-12, PG-14, PG-15), `implementation` (IM-1: app frame,
  `EuiProvider`, header popover, `EuiAvatar`), `text` (CR-2, A-11 to A-13, L-22), `glossary`
  (the labels of the sections and links).
- **Typical decisions:** Which sections and links does the menu have? Which icon does a section
  have? Do not mix linked and not linked root items of the menu (REF-E8).

## PT-12: Time chart

The base of each chart over time. One configuration object sets the content. The theme, the
panel header, the axes, the legend and the accessible text are the same in each chart (D-1).

- **Structure:** a panel (D-1a). The panel header has the title in bold text at the upper left, an
  optional subtitle under it and an optional link with verb, noun and an arrow icon at the upper
  right (D-6a). Under the header: the plot, the legend from 2 entries (D-17) and a text line that
  explains the bands and the markers without color (CR-4, D-36), in the form of H-35. The legend
  is under the chart at each width. The title tells the measure, the unit, the period and the
  split, so the axes have no title (D-7, D-14).
- **Configuration:** series of the types bar, line and dashed line. A projected part of a series
  has the hue of its series, a texture (bars) or a dash (lines) and its own name in the legend
  (D-37). An average is a dark line, its values a light line of the same hue (D-23). A budget or a
  plan is a dark neutral dashed line. Bands above or below a threshold, from a date. Reference
  lines at a value or at a date with a label ("0 €", "Jahreswechsel"). Markers with an icon, a
  label and an optional count as text ("8 Kategorien", A-10). The time unit is a day or a month. The
  first level of the time axis has the short month names of F-9 ("Jän.", "März"). A day axis
  over about 2 months or more has one tick for each month; a shorter day axis shows the days
  ("08.11.", D-14, F-8) on one level: the month is in the day label, not a level of its own (a
  difference from D-12, spec #119, Q1). A time axis that covers more than one calendar year has the year as its second
  level: a darker line at the first value of each year, and the year under the labels of the
  first level (D-12, D-12a). A first year with fewer than 3 months on the axis gets no year label: at a small
  width, its label touches the label of the next year (D-15). The title names the first month
  with its year (D-7), so the axis keeps its context. Each series has its own hue with a contrast of 3:1 on the panel in each display
  mode (PG-12, D-20), 5 series at maximum (BU-1).
- **Base:** `TimeChart` in `ui/src/chart/`. Use it as
  [`ui/README.md`](../../ui/README.md#use-timechart) tells. Model: the four chart
  panels of REF-E5 (`research.md` of the run `2026-12-11-report-rebuild`, section "Model of
  TimeChart"). Demo: `#zeitverlauf` on the catalog page. `ThresholdChart` (PT-9) is a
  configuration of it.
- **Rules:** `charts` (D-1 to D-3, D-6a, D-7, D-12, D-14, D-17, D-23, D-24, D-27, D-29, D-31 to
  D-33, D-35 to D-38, C-3, C-4), `numbers` (F-1 to F-5, F-9, F-13), `help` (H-4b for a special
  term of the legend, H-35 for the text line), `implementation` (CR-15, IM-1).
  The rollover: the tooltip shows the date and each series at that date, without a crosshair line
  or band (D-38).
- **Typical decisions:** Does a series need bars (C-4: a line by default, bars only with a
  reason)? Which value is projected and from which date? Does the chart need a band, or is a reference line enough? Which link
  goes into the header? Do not put a metric row into the panel: a page puts metrics into their own
  panel (B-6, BU-5).

## PT-13: Year grid

A grid of rows × the 12 months of one year. One configuration object sets the content. The grid
shows all rows on one page: pagination cuts the groups apart (PG-13, an exception to CR-9).

- **Structure:** from top to bottom:
  1. The search toolbar of PT-10 (TB-13): "Spalten auswählen" in its own row; then the controls,
     for example a button group that selects the values of the grid, the search field with
     its suggestions (H-36) and the filters. The toolbar has no link "Begriffe": each
     column title with a special term has a question-mark icon with the definition in a tooltip
     (H-4, H-4b). The terms of the buttons that
     select the values have their tooltip at the column of the year sum. A grid without rows
     shows only the controls, without the search.
  2. Count line: "24 Kategorien"; during a search "5 von 14 Kategorien", without a range, and
     "Filter zurücksetzen" at its right end (TB-2).
  3. Table: a first column with the row name that stays visible on horizontal scroll, 12 month
     columns ("Jän." to "Dez.", F-9), then the year columns. A group row has the sums of its
     group. The footer row "Summe" has the sums of all rows (PG-8). Amounts are right-aligned
     with tabular numerals and are not cut (PG-4 to PG-7).
  4. A text line that names the running month (H-35).
  5. Empty state in place of the table (ST-1). When no row matches the search: "Keine Kategorie
     gefunden" with the action "Filter zurücksetzen" (ST-2).
- **Search:** a word without a field searches the row name. The fields are the row name, the
  group (only with more than 1 named group), the status "Über Budget" (only when the
  cells show the mark and a budget exists, V-8) and each year column as a number. A long column title has a short field name:
  `erwartet`, `unterschied` (H-28). The months are no fields. The toggle
  "Über Budget (5)" and the menu "Gruppe" with the order of the group rows have the same conditions and write a clause into the search
  text (FL-9). During a search, the
  grid shows only the matching rows; a group row stays when 1 of its rows matches. The group rows
  and "Summe" sum only the matching rows. During an error, the grid keeps the result of the last
  valid search (FL-9). A page keeps the search text in the hash (PG-3).
- **Hidden columns:** "Spalten auswählen" lists only the year columns. The row name and the months
  stay. At least 1 year column stays. A grid with 1 year column has no "Spalten auswählen"
  (TB-13). The grid does not save the hidden columns.
- **Marks:** the column of the running month has a subdued background, a text in its column title
  for a screen reader and the text line under the grid. A month over the budget has an arrow icon
  with the text "Über Budget". A month with a note has a comment icon with the text "Mit Notiz";
  the note is its tooltip. No mark uses color alone (CR-4, A-10).
- **Base:** `MonthGrid` in `ui/src/grid/`, on a custom `EuiTable`. Not `EuiDataGrid`: it
  cuts amounts (PG-5). Not `ListTable`: its `EuiBasicTable` has no group rows. Use it as
  [`ui/README.md`](../../ui/README.md#use-monthgrid) tells. Use in the app:
  `ui/src/report/YearGridTab.tsx` and `ui/src/plan/ProposalView.tsx`. Demo: `#monatsraster` on the catalog page.
- **Rules:** `pages` (PG-3 to PG-9, PG-13, TB-2, TB-13), `numbers` (F-1 to F-5, F-9, F-13), `help`
  (H-4 to H-6, H-21, H-22, H-27 to H-36), `text` (A-2, A-10), `flows` (FL-9, ST-1, ST-2), `messages`
  (E-17), `implementation` (CR-15, IM-1, IM-2).
- **Typical decisions:** Which groups, and does a single group need a group row? Which views does
  the button group offer? Which year columns? Which value does a future month show? When is a
  month over the budget?

## PT-14: Chat with Claude in a page

A page where the end user gives Claude a task in own words and gets a result that the page shows.
The page has no model. Each message is a task that Claude runs in the Claude desktop app
([ADR 0013](../adr/0013-plan-from-a-chat-with-claude.md)).

- **Structure:** from top to bottom:
  1. Page header: the title, a status badge with the state of the draft, the actions (PG-1). The
     action that applies the result is the one primary action (BU-4).
  2. A warning callout directly under the page header, if the result needs attention (E-20).
  3. Panel "Chat mit Claude" at the top of the page, not in a flyout (B-3). The panel is an
     `EuiResizableContainer` with `direction="vertical"` and a fixed height. It has two parts
     and a handle between them:
     - The messages: an `EuiCommentList` with its own scroll. It shows its end after each
       message. The names are "Du" and "Claude" (V-1).
     - The input: a subdued area with a line at its upper edge. It has a field with a label, the
       limit of the content (V-18) and the send action as a text button with a verb and a noun
       (CR-2). No icon button. When a result exists, the send button has no fill: the action
       that applies the result is the primary button in view (S-9).

     The fixed height of the panel is a size. No token of the theme fits it: record the value
     in the plan.
  4. The results below the chat, and only when a result exists: facts, a chart (PT-12), tables
     in tabs (PG-3, PT-13). Each table has the search toolbar of PT-10 (TB-13). Two tables of
     the same kind, for example "Einnahmen" and "Ausgaben", have one toolbar and one count line:
     a table without a match does not show, and its sums follow the search. A fact of the
     result, for example "Einnahmen minus Ausgaben", does not follow it. A draft without a
     result shows an empty state there (ST-1).
- **Start state:** the page shows only the page header and the panel. The panel has one
  sentence, a combo box with examples, the text area and the first button. A selected example
  goes into the text area, and the end user can change it. No chart and no table: these come
  from a calculation of Claude (P-2).
- **States of a draft:** each state is a badge with a text (PG-11) at the level of HS-11.

  | State | Meaning | Shows in the chat |
  | --- | --- | --- |
  | "Wartet auf Claude" | The task is stored. Claude did not take it yet. | The box "Claude antwortet in der Claude-App" with "Chat öffnen" and "Nachricht kopieren" |
  | "Claude antwortet" | Claude runs the task. | An `EuiLoadingSpinner` and "Claude antwortet…". One comment is a small area, so a spinner replaces the progress bar of ST-5 (ST-4, L-8) |
  | "Claude fragt" | Claude stored a question. | The question with numbered answers and one button for each answer (V-16, V-17) |
  | "Vorschlag liegt vor" | Claude stored a result. | The answer text. The results show below the chat. |

- **Hand-over to Claude:** the page cannot start Claude. While a task waits, the chat tells this
  and gives two actions: "Chat öffnen" (the link `claude://claude.ai/new?q=<prompt>`, REF-M3) and
  "Nachricht kopieren" (the fallback).
- **Messages:** the page shows a whole message when it is stored. No streaming of text and no
  animation that types a text (D-3).
- **Base:** `Chat.tsx` in `ui/src/chat/` (`ChatPanel`, `Chat`, `ChatStateBadge`, on
  `EuiCommentList` and `EuiResizableContainer`), `PlanPages.tsx` in `ui/src/plan/` (the
  page "Neuer Plan" and the page of a draft) and `PlanChat.tsx` next to it (the input of each
  state). See [Use Chat](../../ui/README.md#use-chat). Spec #134 builds the results and
  the approval. EUI has no chat component (REF-E10). Do not copy the prototype (`src/plan/`
  of the UI source on the branch `proto/2026-12-13-plan-with-claude`).
- **Rules:** `pages` (B-3, PG-1, PG-3, PG-11, PG-12, S-9, TB-2, TB-13), `charts` (D-3, and the rules of PT-12),
  `flows` (ST-1, ST-2, ST-4 to ST-6, FL-1, FL-6, FL-9), `status` (HS-9, HS-11), `prevention` (P-2, P-3), `implementation` (CR-15, IM-1:
  `EuiCommentList`, `EuiResizableContainer`, `EuiComboBox`, `EuiTextArea`, `EuiLoadingSpinner`,
  `EuiDescriptionList`), `text` (CR-2, V-1, V-16 to V-18, L-8), `help` (H-16 to H-18, H-20b),
  `messages` (E-12 to E-14, E-20), `numbers`, `glossary`.
- **Typical decisions:** Which task does Claude do, and which tool calculates and checks the
  result (PT-0)? Which examples does the combo box offer? Which results show below the chat?
  Which action applies the result, and how does the end user undo it (FL-1)?
## PT-15: Facts of one object

A page that shows the facts of one object, for example the open book. The end user cannot change
the facts in the app. The end user changes a group of facts in the chat, or not at all.

- **Structure:** the page header (title and a description of one sentence, no primary action,
  PG-1, BU-4). Then one `EuiPanel` (`hasBorder`) for each group of facts, from top to bottom.
  Each panel has, from top to bottom:
  1. The name of the group as an `h2` in `EuiTitle` (`size="xs"`): a panel title on a page
     without section headings (PG-16, D-6a).
  2. An `EuiDescriptionList` with `type="responsiveColumn"` and `columnWidths={[1, 3]}`: the name of each fact on the left,
     its value on the right. On a small screen, the list returns to rows.
  3. Under a value, a hint in subdued small text only when it adds a fact about the value, for
     example the source of the value: "Du hast diesen Ort im Chat festgelegt." (H-20c; the place
     under the value as H-16 for a field). No hint that only repeats the name of the fact.
  4. One sentence in subdued text under the list when the end user changes the group in the chat.
     The sentence tells the chat action. No button (BU-4; as the row "Action only in the chat" of
     ST-2): "Einen anderen Ort legst du im
     Chat mit `/beancount:location` fest." A slash command stands in `EuiCode` inside the
     sentence (L-22).
- **Values:** a date in the list has the table format (F-8): "07.12.2026". A date with a time:
  "07.12.2026, 18:42" in the time zone of the browser (F-8, F-16: no "Uhr" in a list). All dates of one list have the same format. A count and an amount come
  from `ui/src/format.ts` (F-1, F-13). A path stands in `EuiCode` with an `EuiCopy` icon
  button "Pfad kopieren" after it. The icon button has a tooltip with its accessible name (A-11).
- **Not:** no read-only form fields: they look like inputs that the end user can change.
  No panel inside a panel. No metric row (AP-1).
- **Base:** none in `ui` yet. The page "Allgemein" of spec #136 builds the first one. Use
  `src/proto/settings/AllgemeinPage.tsx` of the UI source (variant A) on the branch
  `proto/2026-12-13-settings` as a reference only. Do not copy it. Model: the read-only tables of
  REF-FV1, not their code.
- **Rules:** core (BU-4, AP-1), `pages` (PG-1), `flows` (ST-2), `numbers` (F-1, F-8, F-13),
  `help` (H-20c, H-16), `text` (A-11, L-22), `implementation` (CR-15, IM-1).
- **Typical decisions:** Which groups, and which facts in each group? Which facts does the end
  user change in the chat, and with which sentence? Does a value need a hint with its source?

## PT-16: Grouped table for a period

An overview page for a period of whole months. It shows one row for each category, grouped by
category group. One tab has one column for each month. The other tab has one set of amount
columns for the period. The page has two modes: the actual
state up to the last booked day, and a forecast that adds the amounts of the active plan.

- **Structure:** from top to bottom:
  1. Page header: the title, one sentence that tells the last booked day, and the period control
     on the right side (PG-1, FL-8). The sentence has the long date: "Gebucht bis 7. Dezember
     2026." When the date of today is later than the last booked day, an information icon shows
     directly after the sentence. A click opens a popover with a title and 2 paragraphs (H-7 to
     H-10). Paragraph 1 tells the age of the last booking. Paragraph 2 tells to import a bank
     statement in the chat. The popover has no button. The sentence and the icon are one row in
     the content area of the page header, below the title. The period control is a button with
     the period as text. It
     opens a popover with ranges and the fields "Erster Monat" and "Letzter Monat". No primary
     action when the page does not write (ST-2).
  2. Optional blocks, directly below the page header. Each block is a subdued panel with a title
     (PG-16: `h2`, size `xs`), a description list or one sentence, and one link (A-4):
     - In the forecast mode: a block that tells the plan that the forecast uses, with a link to
       the plan.
     - In the actual mode: the block of the source of the budget. It shows when the period has a
       budget month. It has 3 cases:
       1. A budget month of the period is at or after the first month of the active plan. The
          title is "Dein Budget kommt aus deinem aktiven Plan". The facts are "Plan" (the name),
          "Freigegeben am" (the date, F-8) and "Gilt" ("ab Jänner 2026", F-10). The link is
          "Aktiven Plan ansehen".
       2. No plan is active, or each budget month of the period is before the first month of the
          active plan. The title is "Dein Budget kommt aus dem Haushaltsbuch". The block has one
          sentence, no description list and the link "Plan erstellen". It does not name the plan.
       3. The period has no budget month, or the page does not know the active plan: no block.
          The page does not know the plan while it loads and when it cannot load. The tables do
          not wait for the plan.

     Then the information callouts. A period without a budget month has a callout that tells
     why in 3 cases:
     - No plan is active: "Kein Plan aktiv" with the link "Plan erstellen".
     - The first month of the active plan is after the last month of the period: "Dein Plan gilt
       ab (Monat)".
     - The last month of the active plan is before the first month of the period: "Dein Plan galt
       bis (Monat)".

     In each other case, a period without a budget month has no such callout. These cases are: the
     page does not know the active plan, or the period and the months of the active plan overlap.
  3. Line chart in its own panel (PT-12): the booked amount of each month. Without a search: one
     line for each group. With a search or a filter: one line for each category of the result, 5
     at maximum (BU-1). The title then tells that the chart shows the 5 largest categories (D-7).
     No budget lines. No chart for a period of 1 month, and no chart when the search finds no
     category. In the forecast mode, the expected part of a line is dashed and has its own name in
     the legend (D-37).
  4. One panel below the chart. It holds the items 5 to 12, in this order.
  5. Tabs (PG-3): "Monate", then "Zeitraum". "Monate" is the first tab. The tabs have the medium
     size and an accessible name, for example "Tabellen der Übersicht". Each tab is a link: a
     click adds an entry to the browser history. A tab is a label, not a heading (PG-20).
  6. The search toolbar of PT-10 (TB-13), inside the panel and below the tabs. Its filter group
     has toggles for a status, for example "Über Budget (5)" and "Ohne Budget", and a menu for the
     groups (FL-9). One search controls the chart and both tabs. The toolbar has no date control:
     the period control of the page header is the one control for the period (FL-8).
  7. Button group, only on the tab "Monate" and only when the period has a budget month. Its
     legend is "Werte der Tabelle". It selects the one value that the month cells show. The
     actual mode has "Gebucht", "Budget" and "Unterschied zum Budget". The forecast mode has
     "Forecast" in place of "Gebucht". The first view is the default.
  8. Count line directly above the header of the table, on both tabs: "18 Kategorien"; during a
     search "5 von 18 Kategorien" and "Filter zurücksetzen" at its right end (TB-2). One count
     line counts the categories of all tables of the tab. No control is between the count line and
     the table. No link "Begriffe anzeigen": each column title with a special term has a
     question-mark icon with the definition in a tooltip (H-4, H-4b).
  9. Tab "Monate": the month table. It is one table for income and expenses, with compressed
     rows. Its columns: "Kategorie", one column for each month of the period, and "Summe". Its
     rows: the groups in their fixed order, with "Einnahmen" first, and the footer row "Summe
     Ausgaben" (PG-8). The footer sums the expense categories only. A table without an expense
     category has no footer. The month table has no status column and no warning badge. One table
     with a footer for the expenses only is an exception to PG-13: two wide tables scroll apart,
     and a sum of income and expenses has no meaning.
  10. Tab "Zeitraum": two tables with aligned columns. The first table has the income, with its
     own column titles (F-3). The second table has the expense groups and the footer row "Summe
     Ausgaben" (PG-8). All rows are on one page (PG-13). Two tables and a footer for the expenses
     only are an exception to PG-13, which asks for one grid with one footer row "Summe".
  11. Text line under the tables (H-35). The tab "Zeitraum" has one if a column does not count
     each month of the period. The tab "Monate" has one only in the view "Unterschied zum
     Budget": it tells the formula and the sign, for example "Unterschied zum Budget: gebucht
     minus Budget. Ein Wert mit „+“ liegt über dem Budget."
  12. Empty state "no result of the search" in place of the button group, the count line and the
     tables (ST-2). The tabs and the toolbar stay. It has the action "Filter zurücksetzen" (FL-9).
  13. Empty state "no data for the period" in place of the chart and the panel (ST-1, ST-2).
  14. Group row, in each table: a button that collapses the group, the group name, the count of
     its categories "(5)" and the sums of the group. On the tab "Zeitraum", it also shows the
     count of its categories over the budget, for example "2 über Budget". The button has
     `aria-expanded` and a label that names the action: "Gruppe Fixkosten einklappen", "Gruppe
     Fixkosten ausklappen" (A-11, A-12). Both tabs share the collapsed groups.
- **Marks:** a category over its budget has a warning badge with a warning icon, the text "Über
  Budget" and a tooltip that tells the next step (E-20, HS-3). A category without budget entries
  has the status "Ohne Budget". Income rows have no status. No mark uses color alone (CR-4, A-10).
- **Base:** `ui/src/budget/`:
  - `GroupedPeriodTable.tsx`: the table with group rows that collapse, on a custom `EuiTable`, on
    the model of `MonthGrid` (PT-13). EUI has no table with row grouping (REF-E12). Use it as
    [`ui/README.md`](../../ui/README.md#use-groupedperiodtable) tells.
  - `model.ts`: the rows and the sums of a period of whole months across the books (PT-0).
  - `overview.ts`: the UI texts and the table configurations of the page: the two tables of the
    tab "Zeitraum", and the month table with its 3 views.
  - `search.ts`: the configurations of the toolbar (`SearchSchema`) and the hash.
  - `OverviewPage.tsx`: the pages "Budget > Übersicht" and "Budget > Forecast", one view in two
    modes (`BudgetLayout`), with the page header, the chart, the panel with the tabs and the
    empty states. It reads its period from the hash
    (`von`, `bis`). The default period of "Übersicht" is the running year up to the running month.
  - `BudgetSource.tsx`: the block of the source of the budget of "Budget > Übersicht".
  - `forecast.ts`: the model of the forecast against the active plan (V21, V22 of spec #132).
  - `PeriodControl.tsx` and `period.ts`: the period control of the page header and the ranges,
    the hash and the month fields of a period (FL-8). Use it as
    [`ui/README.md`](../../ui/README.md#use-periodcontrol) tells.
  - `InfoPopover` of `ui/src/help/`: the information icon of the page header with its popover.
    Use it as [`ui/README.md`](../../ui/README.md#the-help-folder) tells.
  - Demo: `#zeitraumtabelle` on the catalog page.
- **Rules:** `pages` (PG-1, PG-3 to PG-9, PG-11 to PG-14, PG-20, PG-23, PG-25, TB-2, TB-13), `flows` (FL-8, FL-9, ST-1, ST-2,
  ST-4), `charts` (D-7, D-37), the budget BU-1, `numbers` (F-1 to F-5, F-8 to F-11, F-13),
  `messages` (E-17, E-20), `help` (H-4 to H-10, H-21, H-27 to H-36), `text` (A-10 to A-12), `status`
  (HS-3, HS-9), `implementation` (CR-15, IM-1). More rules of this pattern:
  - The period, the search text, the collapsed groups, the tab and the view of the month table
    are in the URL hash, for example
    `#budget/uebersicht?von=2026-01&bis=2026-12&q=…&zu=…&tab=zeitraum&werte=budget` (PG-3).
    - `tab=zeitraum` selects the second tab. The first tab has no parameter.
    - `werte=budget` and `werte=unterschied` select the second and the third view. The first
      view has no parameter.
    - Each other value of `tab` or `werte` counts as the first tab or the first view. A period
      without a budget month shows the first view, also with another view in the hash.
    - A change of the view replaces the hash without an entry in the browser history, as the
      search does.
    - A change of one parameter keeps each other parameter. The link of a tab has the current
      search text, view and collapsed groups.
  - The search text stays on a change of the tab. This is an exception to PG-3, which removes
    the search text on a change of the tab: both tabs have one toolbar with the same fields.
  - The tables of the tab "Zeitraum" have one set of amount columns for the period, not one set
    for each month: 12 months then give 39 columns. The month table has one amount in each month
    cell, and the button group selects it. Each table has one row for each category, not for
    each group: with one row for each group, the search finds only groups.
  - The month table has no maximum number of month columns. It scrolls horizontally inside its
    panel, and the page does not (PG-25). The title of a month column is the short month name
    (F-9): "Jän.". When the first and the last month of the period are in different years, the
    title also has a no-break space and the year with 2 digits: "Jän. 26". A month column has a
    width for "−12.345 €". The column "Kategorie" is narrower than on the tab "Zeitraum": 12
    months and "Summe" fit into the panel at a window width of 1440 px.
  - A month cell without a value is empty: no dot, no dash and no "0 €". "No value" means: the
    amount of the model, with its cents, is 0. This is an exception to PG-23, which says that
    an amount of zero is a value. The reason: a category has a cell for each month of the
    period, and a month without a booking or without a budget entry has the amount 0 in the
    model. A table of mostly "0 €" hides the months with an amount. The year grid (PT-13) does
    the same.
  - An amount that is not 0 and rounds to 0 shows "0 €". A cell of a group row or of the footer
    is empty when each cell of its column is empty.
  - "Unterschied zum Budget" is the first value minus the budget, for income and for expenses,
    always with its sign: "+120 €", "−80 €", "±0 €" (F-4). It is not "Übrig".
  - A difference cell of a category is the rounded first value of the month minus the rounded
    budget of the month. So the 3 views of one month agree: "101 €" booked and "50 €" budget
    give "+51 €", also when the amounts are 100,50 € and 50,40 €. The cell is empty when its
    month is no budget month, or when both amounts of the model are 0. A budget month with one
    amount that is not 0 shows its difference, also "±0 €".
  - The column "Summe" of a category is the value of the period from the model: the same number
    as on the tab "Zeitraum" (V-11). In the view "Unterschied zum Budget", it is the first value
    of the budget months, rounded, minus the budget of the period. So the rounded months of one
    row can add to 1 € more or less than its "Summe". "Summe" of a group row and of the footer
    adds the "Summe" of their rows. "Summe" is never empty.
  - The remaining amount ("Übrig" in the [glossary](../language-standard/glossary.md)) has no "+"
    (F-4).
  - A row rounds its amount to whole euros (F-5). A group sum and the footer add the rounded
    rows, so that each sum agrees with the rows that the user sees. In the month table, a group
    row and the footer add the rounded cells of each month column.
  - A period without budget entries shows only the booked amounts: no budget columns, no status,
    no filter for a status and no button group. The search offers only the columns that show.
    Exception: both tabs use one search configuration, also the fields and the filters of
    columns that only the tab "Zeitraum" shows, for example "Über Budget". One search controls
    both tabs and the chart, so its fields do not change with the tab.
  - A budget is only a budget entry of the book. An approved plan writes the entries. A budget
    never shows without its source: budget entries without an active plan that covers them show
    with the block "Dein Budget kommt aus dem Haushaltsbuch" (spec #453).
  - A sticky first column has an edge and the background of its row, also in the footer (PG-13).
  - The name of a category is indented under its group row by the width of the button of the
    group row.
- **Typical decisions:** Which ranges does the period control offer, and where does the period
  end? How does the running month count? Which columns does each mode show? Which status filters
  does the filter group offer? What does the page show without a budget or without an active
  plan?

## PT-17: Tree table

A table that shows a hierarchy of rows with an amount for each row. The tree shows all rows on
one page: pagination cuts the groups apart (PG-13).

- **Structure:** from top to bottom:
  1. The search toolbar of PT-10 (TB-13). Its fields are the columns of the tree. A switch that shows hidden
     rows, for example "Geschlossene Konten anzeigen", stays above the toolbar.
  2. Count line: "15 Konten und Kategorien" (TB-2). It counts the rows below the first level.
  3. Table: a compressed custom `EuiTable`. The first column has the name of the row. It is the
     row header. Each level has an indent. A parent row has an arrow button before its name. A
     row can have a token for its type before its name. The amount column is right-aligned with
     tabular numerals, and no amount is cut (PG-4 to PG-7). A group row has the sum of its group
     only if the sum has a meaning (PG-8). A column title with a special term, for example
     "Saldo", has a question-mark icon with the definition in a tooltip (H-4, H-4b).
     - A name wraps only between words and never breaks inside a word: the EUI class
       `eui-textBreakNormal` (PG-5). When the tree is narrower than the longest word and the
       amount, it scrolls horizontally (PG-6).
     - An amount stays on one line. A row can show positions under its amount, for example
       "12 FONDS" (F-6). Each position stays whole, and the note wraps between positions.
     - A parent row with an amount shows no positions: its value in euro is enough. A parent row
       without an amount shows them, so that the empty amount has a reason.
     - Optional columns stand after the amount column, right-aligned with tabular numerals (PG-4).
       Each column has a title, a type (a whole number or a date), an optional short field name
       for the search (H-28) and an optional help text for its title (H-4). Each row gives the raw
       value of each column. The tree formats the value, and the search reads it: `buchungen>10`
       compares numbers, `letzte<2026` compares dates. A row without a value has an empty cell.
       A tree without optional columns has the two columns.
  4. An optional text line that tells which amount a row shows (F-11, H-35).
  5. Empty state in place of the count line and the table (ST-1, ST-2).
- **Search:**
  - The tree shows each match, its parents and all rows below it. All parents are open. After the
    search, the rows that the end user closed are closed again.
  - The count has only the matches: "5 von 28 Konten und Kategorien". A row that shows only as a
    parent or a child does not count.
  - The amounts stay the full sums. They do not follow the search, unlike the sums of PT-13.
  - The search finds only the rows that the switch shows.
  - The selected row stays selected, also when the search does not find it.
- **Keyboard and roles:** the roles of a tree grid, one tab stop for the rows and the arrow keys
  (N-5). The help icon of a column title is a tab stop of its own, in the header (H-4).
- **Arrow button:** an icon button with a tooltip (A-11). Its accessible name tells the action and
  the row: "Bank zuklappen", "Bank aufklappen". The row has `aria-expanded`, not the button. The
  button is not a tab stop: the arrow keys open and close a row (N-5).
- **Selected row:** a click on a row or the Enter key selects it. The selected row has
  `aria-current="true"` and a second signal that is not a color and not bold text, for example a
  thick line at the start of the row (CR-4, A-10). The address keeps the selection.
- **Row that opens a detail flyout:** the name of a row is a link to the address of the row. The
  page can show the details of the selected row in a detail flyout beside the tree (PT-8). The tree
  stays visible and usable. The selected row is the open row. A row without an address, for example
  a group row, has no link and opens no flyout. When the flyout closes, the focus goes back to the
  link of the row (PG-12), and the search text of the tree stays.
- **Token for the type:** an `EuiToken` of size `s`. The icon and the shape tell the type, not
  only the color (CR-4, A-10). A screen reader gets the type of the token (A-2). The token
  does not use the HTML `title` attribute as a tooltip (H-4a). The colors of the tokens of
  the account types are a recorded exception to HS-7. A test computes the contrast of each token
  in each display mode (PG-12, PG-14).
- **Base:** `SearchTree` in `ui/src/tree/SearchTree.tsx`: the toolbar and the tree `TreeTable`
  (`ui/src/tree/TreeTable.tsx`), on a custom `EuiTable` as `MonthGrid` (PT-13). `AccountToken` in `ui/src/tree/accountToken.tsx` has the one
  mapping of the account types to their tokens. The steps are in
  [Use TreeTable](../../ui/README.md#use-treetable). The catalog page "Baumtabelle" shows
  it. The first use in the app is the chart of accounts in `ui/src/konten/` (spec #133). The
  first use with optional columns and a detail flyout is the page "Kontenplan": the columns
  "Buchungen", "Erste Buchung" and "Letzte Buchung", and `AccountDetails` (spec #459).
  Not `EuiTreeView`: a node has one label, so the amounts do not align, and a click always toggles the node (REF-E13). Model:
  REF-B5.
- **Rules:** `status` (N-5, HS-7), `pages` (PG-3 to PG-8, PG-12 to PG-14, TB-2, TB-13), `numbers` (F-1 to
  F-6, F-11, F-13), `text` (A-10, A-11), `help` (H-4, H-4a, H-4b, H-28, H-35, H-36), `flows` (FL-9, ST-1, ST-2),
  `implementation` (CR-15, IM-1, AP-15:
  spacing from `euiTheme.size`).
- **Typical decisions:** Which rows are open at first? Which groups have a sum? Does a parent
  row show its own amount or the sum with the rows below it? Which rows are hidden at first, and
  which filter shows them? What does the selection show next to the tree? Which optional columns
  does the tree have? Does a row open a detail flyout?

## PT-18: Timeline of events

A short list of dated events. The timeline shows all items on one page. It has no pagination and
no search. Its only filter is the filter for the type of the event. A list that can become long,
or that needs a search or more filters, uses PT-10 (TB-7 to TB-9).

- **Structure:** from top to bottom:
  1. Page header with the title and a description of one sentence (PG-1).
  2. Optional: the filter "Art" with the types of the events and "Filter zurücksetzen" (FL-9),
     when the list has more than one type. The address keeps the filter (PG-3).
  3. Count line: "12 Ereignisse" (TB-2). With a filter: "2 von 12 Ereignissen".
  4. `EuiTimeline` with an accessible name. One `EuiTimelineItem` for each event, the newest
     first (PG-9). An item has an icon on the left side and the event on the right side: the date
     (F-8), the type and the description.
  5. Empty state in place of the timeline (ST-1). A list without an event: the empty state
     replaces the whole page (ST-3).
- **Icons and content:** the size of an icon and the wrapper of the content are in the row
  "Timeline of events" of [section 21](../design-standard/components.md#21-components-for-the-patterns-of-this-standard) (IM-1).
  An icon that carries a meaning has an accessible name, and the text of the item tells the same
  meaning (CR-4, A-10).
- **Base:** `EreignissePage` in `ui/src/konten/EreignissePage.tsx` (spec #133).
  Model: REF-B3. The EUI page of the timeline points to `EuiCommentList` for logged actions
  (REF-E13): an event of the book is not a logged action.
- **Rules:** `pages` (PG-1, PG-3, PG-9, TB-2, TB-7 to TB-9), `numbers` (F-8), `text` (A-10), `flows`
  (FL-9, ST-1 to ST-3), `implementation` (CR-15, IM-1).
- **Typical decisions:** Can the list become long? Then use PT-10. Does the icon tell the type of
  the event, or is it the same for each item? Which text tells the difference to a different
  list of the same book?

## PT-19: Metric grid

Rows of metric cards below the chart of an overview page (PT-1). Each card shows one key figure
of the book. A click on a card opens the page that explains the number.

- **Structure:** below the chart that answers the primary goal (AP-1, B-3), one block for each
  row, from top to bottom:
  1. The heading of the row, as `EuiTitle` with `size="m"`, an `EuiSpacer` of size `xxl` above
     and `m` below. The heading names the period of the row: "Jänner–Dezember 2026". Follow the
     heading sizes of spec #236 when it is merged. A row with a special term (H-4b) has the
     legend of definitions: the link "Begriffe anzeigen" with a list icon at the right end of the
     line of the heading. It opens a popover with the title "Begriffe" and one definition for
     each term, in the order of the cards (H-25 to H-27). A card title takes no icon: the chart
     library draws it. A row without a special
     term has no link.
  2. The cards of the row in one `EuiFlexGrid` with `gutterSize="m"`: 4 columns from the
     breakpoint `xl`, 2 below, 1 below `m` (C-28, C-29, BU-5: 4 cards in a row at maximum). No
     panel around a row: each card is its own panel (B-6). No raw CSS grid (IM-2).
  3. Each card: one `EuiPanel` (`hasBorder`, `paddingSize="none"`) with its own metric chart of
     140 px (C-29). Title, subtitle, extra and value as C-21a. A plain background. A gray trend
     (C-24a, REF-E17) or a progress bar (C-24), not both.
- **Values:** the value is a number with `valueFormatter` from `ui/src/format.ts`, so that
  the unit "€" is smaller than the number (F-1, F-13, C-21a). A value that cannot be calculated is
  "k. A." (C-30). A negative value has an arrow as second signal (C-26). A change against a
  different period is neutral (C-26a). Only the comparison with a budget has a status (HS-3). A
  value of a period with the running month names the last booked day; an average counts only
  complete months (C-31a).
- **Click:** a card with a target page has an arrow icon in the upper-right corner. Its chart has
  `onElementClick`, which sets the hash (PG-12, A-13). The library then makes the title a button.
  A card without a target has no `onElementClick` and is not a button. So each card has its own
  chart.
- **Not:** no row of metric tiles as the first element of the page (AP-1). No status color for a
  change against a different period (C-26a). No tooltip on the trend (C-27a). No outer panel
  around the cards (B-6).
- **Known limits:** the library renders the title of each card as an `h2` (C-27a, D-32). The arrow
  icon of a card has no text; the title is a button with a name (spec #135, Q24). The library draws
  the icon of a status badge as text without `aria-hidden`: a screen reader reads it before the
  status text (ticket #280). The library names a progress bar "<value label> of <title>" and gives
  it the title "0 to <max>", which shows at the pointer: the parts "of" and "to" stay English, also with German
  labels. Without the labels, the name is "Percentage of <title>" (ticket #281).
- **Base:** `ui/src/kennzahlen/MetricGrid.tsx` (the row of cards), `periodCards()`, `monthCards()` and `outlookCards()` in
  `ui/src/kennzahlen/keyFigures.ts` (the cards of a row as data). How to use it:
  [Use MetricGrid](../../ui/README.md#use-metricgrid). The
  components and props are in the row "Metric card" of the
  [table of IM-1](../design-standard/components-charts.md#22-components-for-charts).
- **Rules:** core (AP-1, B-3, B-6, BU-5, CR-4), `charts` (C-21 to C-31a, D-31 to D-33), `pages`
  (PG-12), `numbers` (F-1, F-4, F-7, F-13), `status` (HS-3), `text` (A-13), `help` (H-4b, H-5,
  H-6, H-6a, H-25 to H-27), `implementation` (CR-15, IM-1, IM-2).
- **Typical decisions:** Which key figures answer a question of B-1? Which rows, and which period
  does each row use? Which card has a trend, which a progress bar? Which page does a click on each
  card open? What does a card show when the value cannot be calculated?

## Examples: from a request to patterns

These examples show how a request leads to patterns and to the first question. They are not a
fixed list. Find the kind of change of each request on its own
([kinds of change](../language-standard.md#load-matrix)).

| Request of the developer | Kind of change | Patterns | First question of the grilling |
| --- | --- | --- | --- |
| "Erstelle einen Import für eine neue Datenquelle" | Text only (new source in the chat) or new view (import page) | PT-0, PT-3, PT-2 | A new source in the existing flow, or a new view? |
| "Erstelle eine Funktion, die regelmäßig Daten prüft" | Text only or new element | PT-0, PT-6, PT-4 | Who starts the checks, and where does the result appear? |
| "Erstelle eine Übersicht eines Kontos" | New view, or new element as a tab of the report | PT-1, PT-4 | Is the primary goal the balance, the upcoming payments or the spending? |
| "Füge eine Seite für die Kategorisierungsregeln hinzu" | New view | PT-5, PT-2 | Does the end user edit rules, or only check the proposals of the rules? |
| "Erstelle eine Seite, auf der Claude einen Plan für ein Ziel vorschlägt" | New view | PT-14, PT-0, PT-12 | Which tool calculates the result, and which action applies it? |
