// The search of the site: docusaurus-lunr-search, with the introduction of each page in its index
// (spec #597, P6).
//
// Reason: docusaurus-lunr-search 3.6.0 loses text, and it has no option for it:
// - It makes an entry for each section of a page and leaves out the text before the first section.
// - It drops a line break before a link: "see the" and "Reference" become "theReference".
// - It writes a quotation mark as "&quot;". Then nobody finds the word beside it.
// This plugin lets it read a copy of the pages without these three causes. The published pages do
// not change. The keywords of a page are no way out for the introduction: the result list shows
// them in full, three times.
// Remove this file when tests/docs_site/test_site_search.py passes with 'docusaurus-lunr-search' in
// its place in docusaurus.config.js.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const lunrSearch = require('docusaurus-lunr-search');

// The end of the title, but not directly before a section: such a page has no introduction.
const END_OF_TITLE = /<\/h1>(?:<\/header>)?(?!<\/header>|\s*<h[23])/;
// The empty id makes the link of the result open the top of the page.
const HEADING = '<h2><a class="anchor" id=""></a>Introduction</h2>';

// The result list shows these quotation marks, and the search ignores them.
const curlyQuotes = (text) =>
  text.replace(/&quot;/g, '"').replace(/([>\s(])"/g, '$1“').replace(/"/g, '”');

const forIndex = (html) =>
  html
    .replace(/\s*\n\s*/g, ' ')
    .replace(/>[^<]+/g, curlyQuotes)
    .replace(END_OF_TITLE, `$&${HEADING}`);

module.exports = function searchWithIntroductions(context, options) {
  const search = lunrSearch(context, options);
  return {
    ...search,
    async postBuild(props) {
      const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-site-search-'));
      try {
        const files = fs.readdirSync(props.outDir, { recursive: true });
        for (const file of files.filter((name) => name.endsWith('.html'))) {
          const html = fs.readFileSync(path.join(props.outDir, file), 'utf8');
          fs.mkdirSync(path.dirname(path.join(copy, file)), { recursive: true });
          fs.writeFileSync(path.join(copy, file), forIndex(html));
        }
        await search.postBuild({ ...props, outDir: copy });
        for (const file of fs.readdirSync(copy).filter((name) => name.endsWith('.json'))) {
          fs.copyFileSync(path.join(copy, file), path.join(props.outDir, file));
        }
      } finally {
        fs.rmSync(copy, { recursive: true });
      }
    },
  };
};
