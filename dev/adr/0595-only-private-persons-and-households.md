# ADR 0595: The plugin is only for private persons and households

Status: accepted, 2026-12-30. Replaces ADR 0005 and ADR 0048 (deleted). Replaces decision Q13 of
[ADR 0011](0011-browser-ui-on-the-mcp-server.md) ("Excel stays"). Spec
[#595](https://github.com/stackread/beancount-plugin/issues/595).

## Context

ADR 0005 (spec #48) planned a Testbuch and a starter chart for each of three target groups: private
persons, small businesses and project managers. Version 0.4.0 had both parts for small businesses. The
parts for project managers were only planned. ADR 0048 limited the plugin to private households on
2026-12-20, and version 0.5.0 removed the parts for small businesses.

A reader had to combine both ADRs to find the decision in force. Texts and functions for a business were
still in the plugin. Examples are a rule for customer invoices and an Excel workbook with a balance
sheet and an income statement. No public text told who the plugin is for.

## Decision

1. The plugin serves only a private person or a household that keeps track of its own money. This is the
   [end user](../language-standard.md#end-user) of the language standard. The public texts name this group.
2. No tool, command or question has a parameter or a choice for a target group:
   `create_demo_book(path)` and `starter_chart(language, currency)`.
3. There is one Testbuch. It is synthetic: `tools/generate_demo_book.py` makes it with a fixed seed. It is
   package data in `plugin/mcp/beancount_mcp/demo/`.
4. "Testbuch" is the one term for the test data.
5. The Testbuch goes into its own directory, by default `~/.beancount/testbuch`. The plugin never writes
   it into the own book of the end user.
6. `create_demo_book` is a separate tool. It shifts all dates by whole months, so that the last
   transaction is in the last full month.
7. No function deletes a Testbuch. Spec #37 manages the books.
8. The plugin makes no Excel workbook. The page in the browser shows the book. For the figures of a date
   or a period, the end user asks Claude in the chat.

## Considered Options

- **Three target groups** (ADR 0005). We had the part for small businesses in version 0.4.0 and dropped
  it in 0.5.0. We planned the part for project managers and dropped it. Each group adds a Testbuch, a
  chart, a question in the chat and a column in the glossary. The two other groups had no user.
- **A parameter for the target group with one value.** Not selected: it is a question without a choice.
- **The anonymized book of the developer as the Testbuch** (ADR 0005). We planned this and dropped it.
  The amounts, dates and categories of a real household stay visible in a public repository. Each new
  version needs a manual review. The tool that anonymized a book had no other user and is gone.
- **The Excel workbook** (ADR 0011, Q13). We had this and dropped it. A balance sheet and an income
  statement are documents of a business. The workbook also needed its own code, its own design tokens
  and one more package.
- **`bean-example` of Beancount as the Testbuch.** Not selected: its licence is GPLv2, and it makes a
  household in the USA with English text.
- **Fixed dates in the Testbuch.** Not selected: after some months, the views of the current month are
  empty.
- **The Testbuch in the own book or in a subdirectory of it.** Not selected: the example data must stay
  apart from the data of the end user.
- **An option of `create_book` for the Testbuch.** Not selected: a separate tool keeps `create_book`
  small and testable.

## Consequences

- The plugin makes no balance sheet for a chosen date and no income statement for a chosen period as a
  document.
- Existing books stay valid. The plugin deletes no account, no transaction and no workbook of an earlier
  version.
- `tests/test_removed_names.py` fails when the docs or the plugin name a removed group or part.
- `tests/test_demo_books.py` compares the output of the generator with the committed Testbuch.
- ADR 0005 also introduced "du" and the numbered list of options in the chat. These rules live in the
  language standard ([V-1](../language-standard/text.md#1-voice), V-16).
