// Override: the components of a page (spec #597, P10).
//
// Reason: @elastic/eui-docusaurus-theme 2.9.0 imports its table components with a relative path.
// An override of one of these files has no effect. This list replaces them.
// Remove this file together with Table.js.

import ThemeComponents from '@theme-original/MDXComponents';
import { Table, TableDataCell, TableHeaderCell } from './Table';

export default {
  ...ThemeComponents,
  table: Table,
  th: TableHeaderCell,
  td: TableDataCell,
};
