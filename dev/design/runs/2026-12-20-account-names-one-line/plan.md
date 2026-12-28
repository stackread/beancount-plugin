# Plan: Show each account name on one line in the account tree

## 1. Goal

- End user: a person who keeps a household book and reads the page "Konten › Kontenplan".
- Time of the end user: a short look, some times each week.
- Primary goal: read the name and the balance of each account, and select an account to see its
  entries.
- Secondary goals: search the entries of the selection.

## 2. Pattern and base

- Pattern: PT-17 (tree table) and PT-10 (list of entries with the search toolbar).
- Base in the code: `plugin/ui/src/tree/TreeTable.tsx`, `plugin/ui/src/konten/KontenplanPage.tsx`,
  `plugin/ui/src/list/ListTable.tsx`, `plugin/ui/src/list/TableToolbar.tsx` — adapt.
- Data source: unchanged: `report_book` through `useBookData(REPORT_KEY, loadReportData)`.

## 3. Layout

From top to bottom, below the page header and the chart:

1. Section heading (`h2`, `EuiTitle size="m"`): the name of the selected row, or "Alle Konten".
   Next to it, as today: the link "Alle Konten anzeigen" and "Saldo: …" or "Summe: …".
2. The search toolbar of the entries, with the full width of the content: search field,
   "Suchsyntax anzeigen", the filters "Art" and "Status", "Spalten auswählen".
3. Two columns from the breakpoint `l`; below it, one column in this order:
   - left, 26em: the panel with the switch "Geschlossene Konten anzeigen" and the tree,
   - right: the count line and the table of the entries, or the empty state.

The tree:

- A name breaks only between words. The name column is never narrower than its longest word. The
  tree scrolls horizontally when its area is narrower than that.
- The amount stays on one line.
- An account row shows its positions under the amount. The note wraps between positions; a
  position never breaks.
- A group row (a row with rows below it) shows only the value in euro.

## 4. UI text

| Element | Text (German) | Rule |
| --- | --- | --- |
| Section heading | "Alle Konten", or the short name of the selected row (unchanged) | L-3, F-12 |
| Link | "Alle Konten anzeigen" (unchanged) | FL-9 |
| Text under the tree | Open: decision Q6 | F-11 |

No other text changes.

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| PG-5 | An amount and a position never wrap or break. A name wraps only between words and is not cut. |
| PG-6, PG-25 | The name column fits its longest word. The tree scrolls horizontally when it is too narrow. Checked at 400 px and 1440 px in the prototype; the build checks 400, 600, 1200 and 2000 px. |
| PG-4, PG-7 | The amounts stay right-aligned with tabular numerals. |
| PG-24 | `responsiveBreakpoint={false}` stays. |
| F-6, F-7 | A position keeps its code: "12 FONDS", with a no-break space. |
| F-12 | Short names, as today. |
| TB-13, TB-2 | The entries keep the toolbar of PT-10. The count line stays directly above the table. |
| FL-9 | The selected row of the tree is the active filter. The heading names it, and "Alle Konten anzeigen" removes it. Both are now above the tree and the entries. |
| PG-16 to PG-19 | The heading stays an `h2` with `EuiTitle size="m"`. |
| PG-3 | The hash keeps the selection, the period and the search text, as today. |
| N-5 | The roles and the keys of the tree do not change. Variant B adds no control to the tree. |
| IM-2 | `eui-textBreakNormal` and `eui-textNoWrap`: utility classes of EUI, no new custom CSS. |
| CR-15 | The EUI pages of section 10. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-4 | 0 primary buttons | 1 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| gap | No pattern puts the toolbar of a table above a filter column and the table. Spec #459 plans the same order for the page "IST". | Approved in the prototype, 2026-12-28. |
| F-6 | A group row does not show the positions that its value in euro contains. | Variant B approved, 2026-12-28. Q6 decides the text under the tree. |
| PT-10 | Below the breakpoint `l`, the tree is between the toolbar and the entries. | Open: Q5. |

## 8. Prototype

- Needed: yes, UI. The developer asked for it.
- Branch: `proto/2026-12-20-account-names-one-line`
- Variants: 0: today. A: each position, the note wraps. B: a group row shows only the value in
  euro. C: a group row shows a count with the list in a tooltip. A, B and C: a name breaks only
  between words; the heading and the toolbar are above the tree and the entries.
- Selected: B.

## 9. Decisions

| # | Question | Answer | Rules |
| --- | --- | --- | --- |
| P1 | What does a long name do? | It breaks only between words. | PG-5, PG-6 |
| P2 | How does a group row show many positions? | Variant B: only the value in euro. An account row keeps its positions. | PG-5, F-6 |
| P3 | Where are the heading and the search of the entries? | Above the tree and the entries. | FL-9, TB-13 |

The open questions of the grilling are in the session of spec #452. This table gets their answers.

## 10. EUI pages

| Component | EUI page | Props used | "Do" and "Don't" items |
| --- | --- | --- | --- |
| Utility classes | `getting-started/theming/utilities/typography/` | `eui-textBreakNormal`, `eui-textNoWrap`, `eui-textNumber` | none on the page |
| `EuiTable` (custom) | `components/tables/custom/`, `components/tables/layout-guidelines/` | `tableLayout="auto"`, `scrollableInline`, `compressed`, `responsiveBreakpoint={false}` | Do: size columns to fit their content. Don't: leave too little space for the column name or body content. Do: right-align numbers. |
| `EuiTitle` | `components/display/title/` | `size="m"` with `h2` | none used |
| `EuiFlexGroup`, `EuiFlexItem` | `components/layout/flex/` | `direction`, `responsive={false}`, `gutterSize`, `alignItems`, `grow` | none used |
| Search toolbar | The pages of the row "Search and filters of a list" of `components.md` | unchanged: `TableToolbar` | unchanged |
