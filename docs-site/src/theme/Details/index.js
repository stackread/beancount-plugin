/** @jsxImportSource @emotion/react */
// Override: the block with details of a page (spec #597, P17).
//
// Reason: Docusaurus 3.10.2 takes the colors of the block from the default styles of Docusaurus.
// @elastic/eui-docusaurus-theme 2.9.0 leaves these styles out. Without a valid color, the browser
// draws the four borders of the arrow, so the arrow is a square, and the block has no border and no
// padding. This override gives the block the colors, the padding and the font size of EUI. The
// arrow and its turn come from Docusaurus.
// Remove this file when the arrow is correct without it after an update of the theme. Check the page
// "How it works" for this.
//
// Not EuiAccordion: without JavaScript, the end user cannot open it.

import { useEuiFontSize, useEuiMemoizedStyles } from '@elastic/eui';
import ThemeDetails from '@theme-original/Details';

const detailsStyles = ({ euiTheme }) => ({
  // "&&" wins over the style files of Docusaurus in each load order.
  '&&': {
    '--ifm-alert-border-color': euiTheme.border.color,
    padding: `${euiTheme.size.m} ${euiTheme.size.base}`,
    borderRadius: euiTheme.border.radius.medium,
  },
  '&& > summary': {
    '--docusaurus-details-decoration-color': euiTheme.colors.textParagraph,
    paddingInlineStart: euiTheme.size.l,
  },
  // The arrow is in the middle of the first line. The space at its left side keeps the turned arrow
  // inside the focus ring.
  '&& > summary::before': {
    left: 'var(--docusaurus-details-summary-arrow-size)',
    top: 'calc(0.5lh - var(--docusaurus-details-summary-arrow-size))',
  },
});

export default function Details(props) {
  const styles = [useEuiFontSize('m'), useEuiMemoizedStyles(detailsStyles)];
  return <ThemeDetails {...props} css={styles} />; // ui-standard-ignore: IM-2 b: the theme 2.9.0 has no colors for details
}
