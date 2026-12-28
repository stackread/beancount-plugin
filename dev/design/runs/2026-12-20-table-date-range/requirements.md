# Requirements: one standard search toolbar for each table

Collected on 2026-12-21 from the code of `plugin/ui/src` at `origin/main` `a04a6a2`. The
developer widened spec #451 on 2026-12-21: the result is one standard for the search toolbar of
each table of a page or a tab (decisions Q7 to Q13 of `plan.md`).

## Requirement of each table

| # | Table | Date control | Period of the page | Columns with a fixed set of values | Controls that keep a place | Width | Shared toolbar today |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Konten › Journal | days, past, all years | none | Art (6, 2 hidden at first), Status (2), Konto (about 20) | "Spalten auswählen" | wide; a flyout makes it narrow | yes |
| 2a | Konten › Kontenplan, tree | none | months, page header | none | switch "Geschlossene Konten anzeigen", collapse of a row | narrow (26em) | no, marker "pending: #247" |
| 2b | Konten › Kontenplan, entries | days, past | months, page header | Art (3 in the demo), Status (2), Konto (11 in the demo) | title row with "Alle Konten anzeigen" and "Saldo", "Spalten auswählen" | narrow, beside the tree | yes |
| 3 | Einstellungen › Daueraufträge | days, coming ("Nächster Termin", can be empty) | none | Status (5), Kategorie (12), Wiederholung (4) | "Spalten auswählen", callout above the list | wide | yes |
| 4 | Einstellungen › Regeln | none | none | Art (3), Status (2), Kategorie | "Spalten auswählen" | wide | yes |
| 5 | Jahresbericht › Unterschiede | months, past, one year | year select | Kategorie (about 15); "Notiz fehlt" as a toggle | row action "Details ansehen", "Spalten auswählen" | wide, tab panel | yes |
| 6a | Jahresbericht › Forecast › Kommende Zahlungen | days, coming | year select, horizon of 3, 6 or 12 months in the chart panel | Status (4), Kategorie (12) | button group of the 2 views above the toolbar, "Spalten auswählen" | wide, tab panel | yes |
| 6b | Jahresbericht › Forecast › Variable Ausgaben | none (the month is a text column, 3 to 12 rows) | year select, horizon | none | button group of the 2 views, "Spalten auswählen" | wide | yes |
| 7 | Jahresbericht › Ausgaben and Einnahmen (year grid) | none (the months are columns) | year select | Gruppe (3, only expenses), Status "Über Budget" (1 value: a toggle) | slot `controls`: button group of 3 values; slot `extra`: "Begriffe"; "Spalten auswählen" for 4 columns | wide, scrolls horizontally | yes |
| 8 | History of an event page | months, past, 10 rows at maximum | none on the page | none | none | wide, few rows, no pages | yes |
| 9 | Budget › Übersicht and Budget › Forecast | none (the rows are categories) | months, page header | Status as toggles "Über Budget (n)" and "Ohne Budget (n)", Gruppe (4) | "Begriffe anzeigen", collapse of a group; one search for the chart and 2 tables; the chart is between the search and the tables | wide | no, own toolbar, marker "pending: #247" |
| 10a | Plan › Übersicht (Einnahmen, Ausgaben) | none | none | Gruppe (3) | none | wide | no, marker "pending: #247" |
| 10b | Plan › Kategorien und Monate (year grid) | none | button group of the plan year | Gruppe (3) | slot `controls`: the plan year | wide, scrolls | no (`MonthGrid` without `search`) |
| 10c | Plan › Konten, Schulden im Plan | none | none | none | none | wide, few rows | no, marker "pending: #247" |
| 11 | Sub-tables in a flyout or an expanded row | none | — | none | none | narrow | exempt (TB-13 "sub-table") |

Not a table: "Konten › Ereignisse" is a timeline with its own filter "Art" and its own "Filter
zurücksetzen". It is out of the scope of TB-13 today.

## Requirements that the tables give together

| ID | Requirement | Source tables |
| --- | --- | --- |
| R1 | The date control works with days and with months. | 1, 2b, 3, 6a (days); 5, 8 (months) |
| R2 | The predefined ranges go into the past and into the future. | 1, 2b (past); 3, 6a (coming) |
| R3 | The predefined ranges fit the rows: a table of one year does not offer "Letztes Jahr". | 5, 8 |
| R4 | A table without a date column shows no date control. | 2a, 4, 6b, 7, 9, 10 |
| R5 | The date control lives beside a period of the page: a month period, a year select or a horizon. | 2b, 5, 6a |
| R6 | The toolbar fits a narrow area of about 30em. | 2a, 2b, each table with an open flyout |
| R7 | The toolbar keeps a place for one control of the view at the left and one link at the right. | 6a, 6b, 7, 9, 10b |
| R8 | A filter is a menu of values or a toggle with a count. | 9 (toggles today), 7 (1 value), 5 ("Notiz fehlt") |
| R9 | A filter can have no column: "Gruppe", "Status" of a grid. | 7, 9, 10a, 10b |
| R10 | One toolbar can control a chart and 2 tables. | 9 |
| R11 | "Filter zurücksetzen" has one place and one behaviour. Today: in the toolbar (1 to 8), not in the toolbar (9), in each empty state. | all |
| R12 | The count line has one form. Today: "1–25 von 112 Einträgen" (`ListTable`), "5 von 14 Kategorien" (`TableCount`), "14 Kategorien" without a search (year grid, budget). | all |
| R13 | The search text is in the parameter `q` of the hash. Today 4 writers exist. | 1 to 9 |
| R14 | A table without pages and a table with group rows or tree rows use the same toolbar. | 2a, 7, 8, 9, 10 |
| R15 | The limit of 12 values for a filter button does not tell a fixed set from free text: "Empfänger" has 11 values in the demo of 6a. | 6a |

## Layout variants from the requirements

| Layout | Structure | Fits | Problem |
| --- | --- | --- | --- |
| A: one row | controls, search, date button, one button for each filter, "Spalten auswählen", extra | wide tables with up to 3 filters: 1, 4, 5, 8 | 2b: 4 rows of controls in the narrow area (R6). 3 and 6a: 3 or 4 filter buttons leave 322 px to 372 px for the search field at 1440 px. |
| B: search above, filters below | row 1: controls and the search field with the full width. Row 2: date button and filter buttons at the left, "Spalten auswählen" and extra at the right | each table: the search field has 755 px to 1143 px | 48 px more height on each table, also on a table with 1 filter (5, 8). |
| C: one button "Filter" | controls, search, date button, one button "Filter" with each filter in its popover, "Spalten auswählen", extra | narrow tables and tables with many filters: 2b, 3, 6a, 9 | A filter needs 2 clicks. The values of the filters are not visible. A toggle with a count (R8) has no place in the row. |

Measured at 1440 px with the demo data (`plan.md`, section 8).
