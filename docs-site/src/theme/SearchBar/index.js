// Override: the colors, the size and the keyboard access of the search in the header (spec #597, look).
//
// Reason: docusaurus-lunr-search 3.6.0 has fixed colors in its result list, and
// @elastic/eui-docusaurus-theme 2.9.0 replaces only some of them:
// - In the dark mode, the grey text of a result has a low contrast.
// - The result that the arrow keys select differs only by a light grey background.
// - On a phone, the field is too narrow for its text "Search Ctrl+K".
// - The plugin has an icon that opens the field, but it does not load the styles of this icon. The
//   icon is invisible, the Tab key stops at it, and the next Tab jumps over the field.
// Remove this file when the four points are correct without it after an update of the theme or of
// docusaurus-lunr-search. Check the result list in both modes and at a width of 390 px.

import { Global } from '@emotion/react';
import { useEuiMemoizedStyles } from '@elastic/eui';
import ThemeSearchBar from '@theme-original/SearchBar';

// ".navbar__search" wins over the style file of the plugin, which the browser loads later.
const RESULT_CLASS = '.algolia-docsearch-suggestion';
const RESULT = `.navbar__search .algolia-autocomplete ${RESULT_CLASS}`;

const searchStyles = ({ euiTheme }) => ({
  // The message "No results found" keeps its white text on a dark bar.
  [`${RESULT}--content:not(${RESULT_CLASS}--no-results) ${RESULT_CLASS}--text, ${RESULT}--subcategory-column`]: {
    color: euiTheme.colors.textSubdued,
  },
  [`${RESULT}--content:before, ${RESULT}--subcategory-column:before`]: {
    background: euiTheme.border.color,
  },
  [`.navbar__search .algolia-autocomplete .ds-cursor ${RESULT_CLASS}--wrapper`]: {
    boxShadow: `inset 0 0 0 ${euiTheme.border.width.thick} ${euiTheme.colors.borderStrongPrimary}`,
  },
  '.navbar__search .search-icon': { display: 'none' },
  // On a narrower phone, a wider field covers the name of the site.
  '@media (min-width: 375px) and (max-width: 996px)': {
    '.navbar__search .navbar__search-input': { minInlineSize: `calc(${euiTheme.size.base} * 9.2)` },
  },
});

export default function SearchBar(props) {
  const styles = useEuiMemoizedStyles(searchStyles);
  return (
    <>
      <Global styles={styles} /> {/* ui-standard-ignore: IM-2 b: @elastic/eui-docusaurus-theme 2.9.0 leaves fixed colors and a too narrow field in the search */}
      <ThemeSearchBar {...props} />
    </>
  );
}
