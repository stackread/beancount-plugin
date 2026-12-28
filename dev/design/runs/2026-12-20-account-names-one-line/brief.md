# Brief: Show each account name on one line in the account tree

Run: `dev/design/runs/2026-12-20-account-names-one-line/`
Request of the developer (verbatim): "The component for filtering is not rendering well."
(spec #452). After the first prototype: "Variant B looks good but headline and search should be
above the filter".

## Classification (step 1 of develop)

- UI class: K2
- Reason: the first request is a layout fix of the tree (K0). The second request moves the
  headline and the search toolbar of the entries above the tree and the entries. That changes the
  structure of an existing view. No new page (not K3).
- Surfaces: the page "Haushaltsbuch", page "Konten › Kontenplan" (`plugin/ui/`).
- Logic part (PT-0): no.

## Context (step 2)

- Cores read: `dev/design-standard.md` yes, `dev/language-standard.md` yes
- Modules loaded: design `pages` (TB-2, TB-13, PG-1, PG-3 to PG-7, PG-12, PG-16 to PG-19, PG-24,
  PG-25), `flows` (ST-1, ST-2, FL-8, FL-9), `status` (N-5), `implementation` (IM-1, IM-2),
  `components` (rows "Table layout", "Tree table", "Search and filters of a list", "Headings");
  language `text` (V-11, L-3, A-10, A-11), `numbers` (F-6, F-7, F-11, F-12).
- Candidate patterns: PT-17 (tree table: the tree with one amount for each row), PT-10 (list
  page: the entries with the search toolbar).
