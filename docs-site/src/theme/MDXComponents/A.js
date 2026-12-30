/** @jsxImportSource @emotion/react */
// Override: the link of a page (spec #597, P9).
//
// Reason: @elastic/eui-docusaurus-theme 2.9.0 shows each link with EuiLink. Docusaurus knows only
// the links of its own component. Without it, a broken anchor does not fail the build, and each
// click loads the full page. This override gives an internal link the component of Docusaurus with
// the styles of EuiLink. An external link keeps the component of the theme.
//
// A link to a file, for example to the picture of a diagram, gets "pathname://". Reason: with
// `trailingSlash: true`, Link of Docusaurus 3 adds a "/" to the address of the file too, and
// "name.png/" does not exist. Link removes the prefix.
//
// Remove this file when the build fails for a broken anchor without it after an update of the
// theme (tests/docs_site/test_site_links.py).
//
// euiLinkStyles comes from an internal file of @elastic/eui 123: EUI does not export the styles of
// EuiLink. An update of EUI can move or change this file. Then the build fails, or the links look
// different. Look at the links of a page after each update of EUI in docs-site/.
//
// EUI page: https://eui.elastic.co/docs/components/navigation/link/

import Link from '@docusaurus/Link';
import isInternalUrl from '@docusaurus/isInternalUrl';
import { useEuiMemoizedStyles } from '@elastic/eui';
import { euiLinkStyles } from '@elastic/eui/es/components/link/link.styles';
import ThemeLink from '@theme-original/MDXComponents/A';

// The build puts each file that a page links to into this folder.
const FILES = '/assets/files/';

// The theme shows a link in the text bold and with a line under it.
const textLinkStyles = ({ euiTheme }) => ({
  fontWeight: euiTheme.font.weight.bold,
  textDecoration: 'underline',
});

// The bar at the top hides a target without this margin. The theme gives it only to a heading.
const targetStyles = { scrollMarginBlockStart: 'var(--ifm-navbar-height)' };

function InternalLink({ href, ...props }) {
  const link = useEuiMemoizedStyles(euiLinkStyles);
  const textLink = useEuiMemoizedStyles(textLinkStyles);
  const styles = [link.euiLink, link.text, textLink, href === undefined && targetStyles];
  const address = href?.includes(FILES) ? `pathname://${href}` : href;
  return <Link {...props} href={address} css={styles} />; // ui-standard-ignore: IM-2 b: the theme 2.9.0 does not use Link of Docusaurus
}

export default function A(props) {
  // A link without an address is the target of an anchor: <a id="name"></a>. EuiLink makes it a button.
  const isExternal = props.href !== undefined && !isInternalUrl(props.href);
  return isExternal ? <ThemeLink {...props} /> : <InternalLink {...props} />;
}
