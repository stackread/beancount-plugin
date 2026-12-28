# Review: Show the page "Übersicht" without the banner of the last booking

## 1. Automatic check

Command: `python3 tools/check_ui_standard.py plugin/ui/src/budget/OverviewPage.tsx`
Result: 0 findings in 1 file. A first run gave one IM-2 finding for a `style` with a maximum width
in the popover. The prototype has no `style` now.

## 2. Checklist

**Classification and context**

- [x] Is the UI class correct? Yes: K2, a new control in the page header of an existing view.
- [x] Did you load each module that the load matrix names? Yes. `brief.md` lists them. The
  module `glossary` came after review finding "notes".
- [x] Does the design use the pattern and the base from the plan? Yes: PT-16 and `BudgetLayout`.

**Text (CR-1 to CR-3, CR-6)**

- [x] Is all UI text German (Austria), in sentence case? Yes.
- [x] Does each button have a verb and a noun? Yes: the accessible name "… anzeigen".
- [x] Are amounts, dates and account names in the format of section 17? The popover: yes. The
  sentence of the page header: no, see R2 (Q10).

**Structure**

- [x] Is the view within the budget? Yes: BU-4 (0 primary actions), BU-11 (2 paragraphs).
- [x] Is no anti-pattern AP-1 to AP-16 present? Yes.
- [x] Does each area that can be empty have an empty state? Not applicable: no new area.
- [x] Is there one primary action for each group? Not applicable: the page does not write.
- [x] Does the code use each EUI component as its page shows? Yes, with one recorded difference:
  no tooltip around the icon button (A-11).
- [x] Does the code use EUI props instead of custom CSS? Yes.

**Charts and tables**

- Not applicable: the design does not change a chart or a table.

**Errors and flows**

- Not applicable: no error and no flow that writes.

**Render and look**

- [x] Did you look at the screenshot of each variant? Yes: A, B, C closed, C open.

## 3. Review with a fresh context

A sub-agent with a fresh context reviewed the plan, the prototype and the screenshots on
2026-12-28.

| # | File and line or screenshot | Rule | Finding | Repair | Status |
| --- | --- | --- | --- | --- | --- |
| R1 | `plan.md` section 10 | CR-15, IM-1 | Three EUI pages were not read: page header, flex, text. | The pages are read. Section 10 has the props and the items. `children` of the page header is a supported place. | repaired |
| R2 | `plan.md` sections 7 and 9 | F-8, V-11 | The sentence of the page header writes "07.12.2026" in running text. Q5 to Q9 had no confirmation of the developer. | Q10 asks the developer. Q5 to Q9 go to the developer for the confirmation. | open: decision of the developer |
| R3 | `plan.md` section 4, `c-icon-open.png` | V-8, V-12, H-1 | Paragraph 1 repeats the date that is directly next to the icon, in a second format. | Proposal: "Die letzte Buchung ist 21 Tage her." (Q12). | open: decision of the developer |
| R4 | `plan.md` section 3 | HS-10, PG-12 | After an import, the icon can go away while its popover is open. The plan did not say where the focus goes. | Section 3: the popover closes, the focus goes to the title of the page. A test shows it. | repaired in the plan |
| R5 | `screenshots/` | PG-14, PG-12 | The screenshots show only the light mode. | The plan and the ticket ask the build to look at the 4 display modes. | repaired in the plan |
| R6 | `OverviewPage.tsx`, comment at the top | IM-1, step 4 | The comment does not name the new EUI pages and still describes the callout of Q16. Prototype only. | Section 5 of the plan: the build writes the comment. | repaired in the plan |
| R7 | `OverviewPage.tsx` lines 456 to 464 | PT-16 (base) | The texts of the popover are in the component, not in `overview.ts` with tests. Prototype only. | Section 5 of the plan: a text function in `overview.ts` with tests. | repaired in the plan |
| R8 | `plan.md` section 4 | H-8, L-17, V-11 (prefer) | "Stand" means a commit in the glossary ("gespeicherter Stand"). | Proposal: title "Letzte Buchung", accessible name "Letzte Buchung anzeigen" (Q11). | open: decision of the developer |

No finding in these areas: language and sentence case, the word lists W-22 to W-34, the numbers
and dates of the popover, the structure of the popover, the layout code, the page header, the
rules for messages and status.

## Gaps in the standard

- H-7 says "directly after the setting". No rule covers an information icon after a sentence of
  the page header.
- No pattern of `dev/design/patterns.md` describes the information icon with a popover.
- PG-1 and the row "Page (PG-1, PG-2)" of `components.md` do not name the `children` of
  `EuiPageTemplate.Header`.
- H-10a lists 4 types of help. A fact from the data is none of them. No rule says if a help icon
  can show only for some data.
- The glossary gives "übernehmen" for "import". ST-2 writes "Importiere im Chat einen
  Kontoauszug.".
- No rule gives the conditions for an information callout that is not a warning.
- No rule gives a width for a help popover.

Proposal: spec #450 (help and side information) takes these gaps.

## Render and look

- Screenshots: `screenshots/a-callout.png`, `screenshots/b-no-callout.png`,
  `screenshots/c-icon.png`, `screenshots/c-icon-open.png` (demo book, light mode, 1440 pixels).
- Defects found: the first try of variant C showed an empty icon button (`iInCircle` is no icon of
  EUI 124). Repaired with `info`. The first try gave the React warning "div cannot appear as a
  descendant of p". Repaired with the `children` of the page header.
- No defect in the last screenshots: no cut text, no second primary button, no color as the only
  signal, one date format in the popover.
- Not looked at: "Forecast" with an active plan (the demo book of the dev server has no active
  plan), the dark mode and the high contrast modes.
- `tools/ui_look.mjs` did not start in the cloud session: its Chromium version is not installed.
  The screenshots come from a script with the installed Chromium. The console showed no error and
  no warning. The keyboard opens the popover with Enter and closes it with Escape, and the focus
  goes back to the icon.
