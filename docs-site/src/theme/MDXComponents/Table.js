// Override: the table of a page and its cells (spec #597, P10).
//
// Reason: @elastic/eui-docusaurus-theme 2.9.0 shows a table with the props that EuiTable has by
// default. The server does not know the width of the window and writes the version for a phone.
// After a direct load of a page, a table on a computer keeps parts of it: no cell padding and no
// lines. The table on a phone shows cards without the column titles. This override switches the
// version for a phone off (PG-24) and lets a wide table scroll sideways (PG-6).
// The theme also does not set the width of a column. Then EUI breaks a word such as
// "create_demo_book" in the middle, and a phone gets columns of a few characters. Each cell here
// asks for the width of its own text, up to a maximum. Longer text wraps.
// The theme also puts EuiText around the text of each cell. EuiText takes the bold font from the
// column titles. Without it, the text has the size and the weight of a table in the app.
// Remove this file when tests/docs_site/test_site_look.py passes without it after an update of the
// theme.
//
// A table of the docs has no search toolbar (TB-13): it is text of a Markdown page, not data.
//
// EUI pages: https://eui.elastic.co/docs/components/tables/custom/
//   https://eui.elastic.co/docs/components/tables/layout-guidelines/

import { Children, isValidElement } from 'react';
import { EuiSpacer, EuiTable, EuiTableHeaderCell, EuiTableRowCell } from '@elastic/eui';
import ThemeComponents from '@theme-original/MDXComponents';

// In em of the table. Code is wider than text, and it has a padding of its own.
const TEXT_CHARACTER = 0.5;
const CODE_CHARACTER = 0.55;
const CODE_PADDING = 1.1;
const CELL_PADDING = 1.3;
const MAX_MIN_WIDTH = 17;

// A code element of a page has the component `code` of the list in index.js, not a DOM name.
const isCode = (node) => isValidElement(node) && (node.type === 'code' || node.type === ThemeComponents.code);

const textWidth = (children, character = TEXT_CHARACTER) =>
  Children.toArray(children).reduce((sum, child) => {
    if (isCode(child)) return sum + CODE_PADDING + textWidth(child.props.children, CODE_CHARACTER);
    if (isValidElement(child)) return sum + textWidth(child.props.children, character);
    return sum + String(child).length * character;
  }, 0);

const minWidth = (children) =>
  `${Math.min(textWidth(children) + CELL_PADDING, MAX_MIN_WIDTH).toFixed(1)}em`;

// stickyScrollbar: a phone shows no scrollbar of its own. Without it, the end user of a phone does not
// see that a long table has more columns.
export const Table = ({ children }) => (
  <>
    <EuiTable responsiveBreakpoint={false} scrollableInline stickyScrollbar tableLayout="auto">
      {children}
    </EuiTable>
    <EuiSpacer size="m" />
  </>
);

export const TableHeaderCell = ({ children }) => (
  <EuiTableHeaderCell minWidth={minWidth(children)}>{children}</EuiTableHeaderCell>
);

// "baseline": a short cell starts at the first line of a long cell beside it.
export const TableDataCell = ({ children }) => (
  <EuiTableRowCell minWidth={minWidth(children)} valign="baseline">
    {children}
  </EuiTableRowCell>
);
