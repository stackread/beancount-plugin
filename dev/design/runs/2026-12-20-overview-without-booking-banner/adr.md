# ADR 0457: The budget pages tell the age of the data in a popover, not in a callout

Status: accepted, 2026-12-28

## Context

The pages "Budget > Übersicht" and "Budget > Forecast" showed an information callout below the
page header when the last booking was older than today: "Letzte Buchung vor 6 Tagen", "Importiere
im Chat einen Kontoauszug, dann sind die Werte aktuell." (Q16 of
[ADR 0014](0014-budget-pages-grouped-period-table-and-forecast.md)). The developer reviewed the
page on 2026-12-20 and asked to remove the banner and to integrate side information better
(spec #457). The page header already told the last booked day: "Gebucht bis 07.12.2026.".

The design had to answer this question: does the information go away, or does it move to a help
pattern? The UI class is K2: the page header gets a new control.

## Decision

The callout goes away on both pages. An information icon in the primary color shows directly after
the sentence "Gebucht bis (date)." of the page header. A click opens a popover with the title
"Stand der Buchungen" and 2 paragraphs: the last booked day with the count of days, and the hint
to import a bank statement in the chat (H-7 to H-10a, BU-11). This is variant C of the prototype.

- The icon shows only when the date of today is later than the last booked day (Q2).
- The last booked day stays visible in the page header without a click (H-2, H-10b).
- The icon button has an accessible name and no tooltip: it opens a popover (A-11).
- The popover has no button and no footer: the import is in the chat (ST-2).
- The pages "Kennzahlen", "Jahresbericht" and "Allgemein" do not change (Q6).

This decision replaces Q16 of ADR 0014 and item 2 of the structure of PT-16.

## Alternatives

- **Variant A: the callout stays.** The developer does not want a banner between the page header
  and the content.
- **Variant B: no callout and no replacement.** The page header tells the date. The count of days
  and the hint to the import are lost on a page with data.
- **A question-mark icon with a tooltip (H-4).** A tooltip defines a term. The content is a fact
  of the book with a recommendation, and a tooltip must not hold essential content.
- **A warning callout or a warning badge from an age of n days (E-20, E-20a).** Old data is not a
  fact that needs attention. No threshold has a reason.

## Consequences

- The build removes the `EuiCallOut` of `BudgetLayout` and `staleDataTitle()`. It keeps
  `STALE_DATA_TEXT`, `daysSinceLastBooking()` and the prop `today`.
- The build adds a shared component for the information icon with a popover and uses it in
  `BudgetLayout` (Q9). `EuiPageTemplate.Header` puts `description` into a `<p>`: the sentence and
  the icon need a place that gives valid HTML, for example the `children` of the header.
- The icon name of EUI 124 is `info`. The name `iInCircle` shows an empty icon.
- `dev/design/patterns.md` (PT-16, item 2), `dev/design-standard/components.md` (row "Popover
  (H-7)"), `dev/design/references.md`, `plugin/ui/README.md` and `docs/learn.md` change.
- Accepted differences:
  - The EUI page of `EuiButtonIcon` asks for a tooltip around each icon button. A-11 gives a
    button that opens a popover no tooltip. The rule of the standard applies (IM-1).
  - H-7 puts the information icon after a setting. Here it is after a sentence of the page header.
    Spec #450 decides the help patterns of all pages and can write the rule.
- The build writes the code again with tests. It does not copy the prototype.

## Sources

- Prototype and run folder: branch `proto/2026-12-20-overview-without-booking-banner`,
  folder `dev/design/runs/2026-12-20-overview-without-booking-banner/`
- References: the EUI page `patterns/help-content/`, read 2026-12-21 (proposed ID REF-E18);
  REF-E1, REF-E2 of `dev/design/references.md`
