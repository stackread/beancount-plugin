// Override: the colors of the button "Scroll back to top" at the lower right corner (spec #597, look).
//
// Reason: the button of Docusaurus 3.10.2 takes the color of its arrow from a variable that
// @elastic/eui-docusaurus-theme 2.9.0 sets only for the light mode. In the dark mode, the arrow is
// black on a dark page. The theme also removes the background of the button, so text of the page
// shows behind the arrow. This override gives both a color of EUI.
// An override of the button itself has no effect: the layout of the theme imports it from
// @theme-original. Thus the styles are here, at the layout.
// Remove this file when the arrow is visible in the dark mode without it after an update of the
// theme.

import { Global } from '@emotion/react';
import { useEuiMemoizedStyles } from '@elastic/eui';
import ThemeLayout from '@theme-original/DocRoot/Layout';

const buttonStyles = ({ euiTheme }) => ({
  'button.theme-back-to-top-button': {
    '--ifm-color-emphasis-1000': euiTheme.colors.textParagraph,
    backgroundColor: euiTheme.colors.backgroundBasePlain,
    border: euiTheme.border.thin,
  },
});

export default function Layout(props) {
  const styles = useEuiMemoizedStyles(buttonStyles);
  return (
    <>
      <Global styles={styles} /> {/* ui-standard-ignore: IM-2 b: the theme 2.9.0 has no colors of this button for the dark mode */}
      <ThemeLayout {...props} />
    </>
  );
}
