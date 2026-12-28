# Research: Show each account name on one line in the account tree

| Question | What exists (file, branch, tool or URL) | Decision | Reason |
| --- | --- | --- | --- |
| Why does a name break into pieces of 2 to 5 letters? | `plugin/ui/src/tree/TreeTable.tsx` on `main`: the amount and its note are in one span with `eui-textNoWrap`, and the name has `eui-textBreakWord`. `plugin/ui/src/konten/KontenplanPage.tsx`: `treeRows()` joins the units of a row with ", "; a group row has the units of each account below it (`accountTree.ts`, `addUnits()`). Measured in Chromium with 6 positions in the row "Konten": the amount column grows from 97 px to 397 px, the name column shrinks from 251 px to 123 px, 23 names break ("Sonderzahlungen" on 14 lines), at each window width from 390 px to 1440 px. | adapt | The table has `tableLayout="auto"`: the one long line sets the width of the amount column, and the name gives its width. |
| How does a name wrap only between words? | EUI utility class `eui-textBreakNormal`: "Reverts the text back to the normal wrapping scheme of not forcing word breaks" (typography utilities). The cell of `EuiTableRowCell` gives its content a forced break, so removing `eui-textBreakWord` alone is not enough (measured). | reuse | An EUI utility class, no custom CSS (IM-2). |
| How does the note wrap without a break inside a position? | `eui-textNoWrap` on each position, not on the whole cell (EUI layout guidelines: short content of unknown length gets `eui-textNoWrap`; monetary values never wrap). `formatUnits()` in `plugin/ui/src/format.ts`. | adapt | PG-5, F-6, F-7. `TreeTableRow.amountNote` is one string today; the build gives the tree a list of positions. |
| Where does the search toolbar of the entries come from? | `plugin/ui/src/list/ListTable.tsx` renders `TableToolbar` itself. `plugin/ui/src/list/TableToolbar.tsx` exports `useTableSearch()`, `TableToolbar` and `TableCount` for a page without `ListTable` (plugin/ui/README.md, "Search on a page without ListTable"). `MonthGrid` and `OverviewPage` use them. | adapt | `ListTable` needs a way to take the search of the page, so that the page can show the toolbar above the two columns. The prototype uses a portal; the build must not. |
| Does a pattern put the search above a filter column and the content? | `dev/design/patterns.md`, PT-10: toolbar, count line, table. PT-17: "Typical decisions: What does the selection show next to the tree?". ADR 0019 (spec #133): the tree beside the entries. Open spec #459: "search and filter above the content" for the new page "IST". | adapt | No pattern has this order today. The ADR of this run records it. |
| Does demo data show the defect? | `plugin/ui/src/demo/journal.ts`: one account in units ("12 FONDS"). `plugin/ui/src/demo/kontenbaum.tsx`: one account in units. | adapt | A group row needs 2 or more positions, so that a test and the catalog page show the case. |

## EUI pages read (CR-15)

| Component | Path under `eui.elastic.co/docs/` | Props and items that the design uses |
| --- | --- | --- |
| Typography utilities | `getting-started/theming/utilities/typography/` | `eui-textBreakNormal`, `eui-textNoWrap`, `eui-textNumber`. |
| Table layout guidelines | `components/tables/layout-guidelines/` | `tableLayout="auto"` and `scrollableInline` on each table; `responsiveBreakpoint={false}`; monetary and short text never wraps; names are not truncated before line 4. "Do: Size columns to fit their content." "Don't: Leave too little space for the column name or body content." "Do: Right-align numbers." |
| Custom tables, tree view, tooltip, badge, button | The pages in the header of `plugin/ui/src/tree/TreeTable.tsx` (read December 2026 for spec #133) | No new prop. |
| Search and filters of a list | The pages of the row "Search and filters of a list" of `dev/design-standard/components.md` | No new prop: the design moves `TableToolbar` as it is. |

## New references

None. Each source is a page of EUI that the reference catalog and section 21 already name.
