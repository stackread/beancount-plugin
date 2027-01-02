# Design standard: States, confirmations and flows

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

Sources: EUI component guidelines for empty prompt, skeleton, progress, toast, modal, steps and
super date picker (eui.elastic.co/docs/components, read December 2026); YNAB file-based import
and Actual Budget import (see [`dev/design/references.md`](../design/references.md)).

## 18. States: empty, loading and feedback

### Empty state

- **ST-1** Give each area that can be empty an empty state. The empty state tells what is the
  situation, why, and what the user can do. It has a title, a description of 1 or 2 sentences and,
  if possible, one action. Do not show only a sentence without an action.
- **ST-2** Select the content by the type of empty state:

  | Type | Example | Action |
  | --- | --- | --- |
  | First use | The book has no transactions yet. | "Kontoauszug importieren" |
  | No results | The filter removes all rows. | "Filter zurücksetzen" |
  | Error while loading | The book cannot be read. | Use the error banner (E-16) or the error page (E-15). |
  | No data for the period | No transactions in Jänner 2026. | A control to select a different period |
  | Action only in the chat | The book has no transactions, and the UI cannot write to the book. | No button. The description tells what the user does in the chat: "Importiere im Chat einen Kontoauszug." |

- **ST-3** If the whole page is empty, center the empty state vertically and horizontally. Do not
  repeat the text of the page header in the empty state. Use one primary action and one
  illustration per page at maximum. Use the vertical layout for 1 or 2 sentences.

### Loading and progress

- **ST-4** For content with a known shape (a table, a chart, a panel), show a skeleton while it
  loads. Give the skeleton an accessible label that tells what loads, for example
  "Buchungen werden geladen". Use one loading state for a group of skeletons. Use a spinner only in
  small areas.
- **ST-5** For a long operation with a known size, show a progress bar with a value and a text:
  "3 von 12 Dateien gelesen". For an operation with an unknown duration, show a progress bar
  without a value and a text with an ellipsis (L-8): "Kontoauszug wird gelesen…". If you know the
  duration, give a real range (V-15).

### Feedback after an action

- **ST-6** After an action that the user just did, show a toast. Tell the result with the object
  and the number: "42 Buchungen übernommen". Do not use "erfolgreich" (W-33). Write one line. Give
  one action at maximum, two only if necessary. Show one toast at a time. Use the success color
  for a completed action.
- **ST-7** Do not show a toast for an earlier action or when a page opens.
- **ST-8** Do not put validation errors only into a toast. They stay in the summary callout and
  at the fields (E-17).

## 19. Confirmations and flows

### Confirmation

- **FL-1** Before an action that deletes data (W-4) or that the user cannot undo in the product,
  ask for a confirmation in a confirmation dialog. If the user can undo the action (every change to
  the book is a git commit), prefer a toast with the action "Rückgängig machen" to a dialog.
- **FL-2** The dialog title is a question with context and fits on one line: "Diese Regel
  löschen?". Do not use "Sind Sie sicher?". Do not put values that the user entered, such as names
  without a length limit, into the title. Put them into the body.
- **FL-3** The body tells the consequence. It does not repeat the title. The primary button tells
  the action (V-10): "Regel löschen". For a destructive action, use the danger color. Always give
  a second button that ends the dialog without an action: "Abbrechen" as an empty button. Add a
  third button only for a frequent alternative.
- **FL-4** Use a dialog only for a short task with one decision. For a task with many steps or much
  input, use a form in the page.

### Flows with steps

- **FL-5** For a flow with steps on separate pages, show the steps with their status at the top.
  Start each step title with a verb: "Datei auswählen", "Spalten zuordnen", "Vorschau prüfen",
  "Buchungen übernehmen". Keep the data that the user entered when the user goes back.
- **FL-6** A flow that writes to the book shows a preview before it writes. The preview gives the
  number of new rows, of rows that are already in the book, and of skipped rows, each with its
  reason. Write only the rows that the user confirms. Show the values exactly as the source gives
  them, and show how the product reads them (for example the date).
- **FL-7** In a mapping of columns, show the interpreted value next to each field, so that the
  user sees an incorrect mapping before the import. Give options for frequent problems: "Vorzeichen
  umkehren", "Getrennte Spalten für Eingang und Ausgang", "Erste Zeile ist keine Überschrift".
- **FL-10** A flow that moves or renames files of the user shows each move first (the old and the
  new place of each file), checks all moves before the first one, moves all or nothing, overwrites
  no file, deletes no file and gives an undo. Sources: REF-BD2, REF-BD3, REF-P1, REF-H1;
  [ADR 0130](../adr/0130-onboarding-sorts-bank-files.md).

### Periods and filters

- **FL-8** Give one control for the period of a page, in the page header. Show the selected period
  as text (C-31). Offer these ranges: "Dieser Monat", "Letzter Monat", "Dieses Jahr",
  "Letztes Jahr", "Letzte 12 Monate". If the control shows only a button, show the period
  elsewhere on the page.
  - For a forecast, offer the ranges "Nächste 3 Monate", "Nächste 6 Monate" and
    "Nächste 12 Monate". Write a no-break space between the number and the word (F-7).
  - For a forecast against a plan that has a last month, offer the ranges "Bis Jahresende",
    "Nächste 12 Monate" and "Bis Planende (Monat)", for example "Bis Planende (Juni 2028)". The
    forecast ends at the last month of the plan.
  - A page whose amounts are amounts of a month, for example a budget, has a period of whole
    months. Its control is a button with the period as text, for example "Jänner–Dezember 2026"
    (F-10). The button opens a popover with the ranges and the two fields "Erster Monat" and
    "Letzter Monat". The selected range has a check icon (CR-4). When two ranges are equal, only the
    range that the end user selected last has it, else the first one. The fields offer only the months
    that the page can show. Do not use a date picker that selects a day.
  - A table with a date column has a date button in its toolbar (TB-13). It limits only the table. So
    a page can have a period in the page header and a date button: an exception to "one control".
    - The button shows the title of the date column, or the range as text: "01.11.–30.11.2026",
      "ab 01.11.2026", "November 2026–Jänner 2027" (F-10). For a condition that is not one range, it
      shows "Eigene Bedingung".
    - Its popover has the ranges, two fields and "Zeitraum zurücksetzen". A column of days has the
      fields "Erster Tag" and "Letzter Tag", a column of months "Erster Monat" and "Letzter Monat".
      An open end of a month field is "Offen".
    - Rows of the past have the five ranges of a page. Coming rows have the ranges of a forecast. A
      coming range starts on the first day of the running month, so that an overdue payment of this
      month is in it.
    - Offer a range only when a row that the table shows without a search is in it.
    - The table names the date column, the direction and the running day. Do not take them from the
      rows.
  - If a period applies only to one panel, put its control into that panel, not into the page
    header. Write the period in the chart title of the panel (D-7). Keep the period of the page in
    the page header.
- **FL-9** Show the active filters near the content. Give the action "Filter zurücksetzen". Use
  "Apply" ("Anwenden") only for a filter in a popover (S-3).
  - In a table with the search toolbar (TB-13), "Filter zurücksetzen" is an empty button of size
    `xs` at the right end of the count line. It shows only when the search text is not empty, and it
    empties the search text.
  - The empty state after a search or a filter keeps its own action "Filter zurücksetzen" (ST-2).
  - Exception (spec #459): a filter that a page owns also changes a part outside the table, for
    example a chart. "Filter zurücksetzen" does not change it. The page shows it near the content
    with its own action ([PT-10](../design/patterns.md#pt-10-list-page)).
  - Each table names its filters. Do not add a filter from the data.
  - A filter button opens a menu of values. It shows only with 2 to 12 options. The field of a column
    with more values stays in the search syntax. The options are in alphabetical order. If the rows
    have a fixed order, for example the groups of "Budget", the options have the same order.
  - A filter for one value with one click is a toggle button. A pressed toggle has a check icon (CR-4, A-10).
    A count of the rows that the toggle selects is text in brackets in its label: "Über Budget
    (5)". Do not show "(0)": write the label without a count.
    - The count follows the search without the condition of the toggle. So it is the number of rows
      that the toggle would show.
    - The toggle is pressed only when the search text selects its value alone.
    - A toggle about the budget shows only when a budget exists.
