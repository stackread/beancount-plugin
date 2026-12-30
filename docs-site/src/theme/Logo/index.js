// Override: no line beside the name of the site in the header (spec #597, look).
//
// Reason: @elastic/eui-docusaurus-theme 2.9.0 draws a line between the name and its version
// switcher. This site has no version switcher, so the line divides nothing.
// Remove this file when the theme draws the line only with a version switcher.

import { Global } from '@emotion/react';
import ThemeLogo from '@theme-original/Logo';

// Only the header: in the menu on a phone, the line divides the name from the buttons.
const noLine = { '.navbar__inner div:has(> .navbar__brand)': { borderRight: 'none' } };

export default function Logo(props) {
  return (
    <>
      <Global styles={noLine} /> {/* ui-standard-ignore: IM-2 b: @elastic/eui-docusaurus-theme 2.9.0 draws the line also without a version switcher */}
      <ThemeLogo {...props} />
    </>
  );
}
