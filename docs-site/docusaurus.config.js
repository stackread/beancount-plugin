// The docs site for end users: the pages of docs/ with Docusaurus and the EUI theme (spec #597).
// Preview: npm --prefix docs-site start
// Build: npm --prefix docs-site run build
// Check: tools/check.sh, step "Docs site", with the tests in tests/docs_site/.
//
// The navigation is navigation.json, so that a test can read it. The corrections of the theme are
// in src/ (overrides of components) and in plugins/ (plugins for Markdown and Docusaurus). Each one
// has a comment with its reason and the condition to remove it.
//
// package.json has one more correction: `overrides` sets react-live to 4.1.7. Reason: the package
// @elastic/eui-docusaurus-theme 2.9.0 names react-live with the `patch:` protocol of Yarn, and
// npm cannot install it. The site has no live code examples, so it does not need the patch.
// Remove the entry when `npm install` works without it after an update of the theme.

const redirects = require('./redirects.json');
const describePage = require('./plugins/describePage');
const restoreTextDirectives = require('./plugins/restoreTextDirectives');
const searchWithIntroductions = require('./plugins/searchWithIntroductions');

const REPOSITORY = 'https://github.com/stackread/beancount-plugin';
const BASE_URL = '/beancount-plugin/';

module.exports = {
  title: 'Beancount plugin',
  url: 'https://stackread.github.io',
  baseUrl: BASE_URL,
  trailingSlash: true,

  // The build fails for each of these defects.
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
  onDuplicateRoutes: 'throw',
  markdown: {
    // A .md file is CommonMark, not MDX: GitHub reads the same files.
    format: 'detect',
    parseFrontMatter: describePage,
    hooks: { onBrokenMarkdownLinks: 'throw', onBrokenMarkdownImages: 'throw' },
  },

  presets: [
    [
      '@elastic/eui-docusaurus-preset',
      {
        docs: {
          path: '../docs',
          routeBasePath: '/',
          sidebarPath: './navigation.json',
          // The settings of the skills in .claude/skills/ are not for end users (spec #515, O4).
          exclude: ['agents/**'],
          beforeDefaultRemarkPlugins: [restoreTextDirectives],
          // A function, because Docusaurus puts the "../" of the path above into the address.
          editUrl: ({ docPath }) => `${REPOSITORY}/edit/main/docs/${docPath}`,
        },
        blog: false,
      },
    ],
  ],

  plugins: [
    './plugins/siteLicenses',
    // The redirects of redirects.json: old address -> new address. Each one keeps the anchor of the
    // old link. dev/README.md, section "Keep the old addresses", describes them.
    [
      '@docusaurus/plugin-client-redirects',
      { redirects: Object.entries(redirects).map(([from, to]) => ({ from, to })) },
    ],
    // The search: the build makes the index, and the browser searches in it. No search service gets
    // the terms. Without `indexBaseUrl`, the index leaves out the start page.
    // Without `disableVersioning`, each result shows the name of the docs version, "Next".
    // The search works in the build ("build", then "serve"), not in the preview ("start").
    [searchWithIntroductions, { indexBaseUrl: true, disableVersioning: true }],
  ],

  headTags: [
    // Without JavaScript, show the text of the page (spec #597, P12). Reason:
    // @elastic/eui-docusaurus-theme 2.9.0 hides each page until its scripts run (its Root.js).
    // Remove the entry when a page is visible without it after an update of the theme.
    {
      tagName: 'noscript',
      attributes: {},
      innerHTML: '<style>#__docusaurus > div[style]{display:flex !important}</style>',
    },
  ],

  themeConfig: {
    navbar: {
      // No key `logo`: the site shows no logo of EUI or Elastic.
      title: 'Beancount plugin',
      items: [
        // Without this item, the theme shows the search only on addresses that contain "/docs".
        { type: 'search', position: 'right' },
        { href: REPOSITORY, label: 'GitHub', position: 'right', component: 'github' },
      ],
    },
    footer: {
      // plugins/siteLicenses.js writes the file. The theme shows no `links`, but HTML in `copyright`.
      copyright: `Beancount plugin · <a href="${BASE_URL}LICENSES.txt">Licences of the packages</a>`,
    },
  },
};
