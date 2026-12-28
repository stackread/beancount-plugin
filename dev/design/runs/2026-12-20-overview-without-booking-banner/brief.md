# Brief: Show the page "Übersicht" without the banner of the last booking

Run: `dev/design/runs/2026-12-20-overview-without-booking-banner/`
Request of the developer (verbatim): "Remove the banner 'letzte Buchung'. See the feedback on help
and info content for a better integration of side information." (spec #457). In the session:
"what abou the info icon https://eui.elastic.co/docs/patterns/help-content/", then "Select variant
C".

## Classification (step 1 of develop)

- UI class: K2
- Reason: question 2 of `classify.md`. The page header of an existing view gets a new control: an
  information icon that opens a popover. The first classification was K1 (a message goes away).
  The selected variant C changed it.
- Surfaces: the page "Haushaltsbuch" in the browser (`plugin/ui/`), pages "Budget > Übersicht" and
  "Budget > Forecast"; the end-user docs (`docs/learn.md`).
- Logic part (PT-0): no. `daysSinceLastBooking` and `lastBookedDay` of `plugin/ui/src/budget/model.ts`
  stay as they are.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `pages` (PG-1), `flows` (ST-1, ST-2), `status` (HS-3, HS-10),
  `implementation`, `components`; language `text`, `numbers`, `messages`, `help`, `glossary`
- Candidate patterns: PT-16 (grouped table for a period: the two pages are this pattern, and its
  structure names the callout of old data). No pattern for an information icon with a popover: the
  rules H-7 to H-10 and the row "Popover (H-7)" of `components.md` describe it.
