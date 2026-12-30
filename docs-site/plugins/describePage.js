// Function for `markdown.parseFrontMatter`: give each page its description for search engines
// (spec #597, P16). The description is the start of the first paragraph of the page.
//
// Reason: Docusaurus 3.10.2 takes the first line with text, also a heading. Eight command pages get
// "What it does", and other pages get a part of a sentence. The pages of docs/ have no front matter,
// so this function sets the value that a page can have there.
// Remove this file when tests/docs_site/ passes without it after an update of Docusaurus.

// A search engine shows about this number of characters.
const MAX_LENGTH = 160;

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' });

// Whole sentences up to the maximum length, but always the first sentence.
function shorten(text) {
  let result = '';
  for (const { segment } of sentences.segment(text)) {
    if (result && (result + segment).trimEnd().length > MAX_LENGTH) break;
    result += segment;
  }
  return result.trimEnd();
}

async function firstParagraph(markdown) {
  // These packages are ES modules: `require` does not load them in each version of Node.js 22.
  const { fromMarkdown } = await import('mdast-util-from-markdown');
  const { toString } = await import('mdast-util-to-string');
  return fromMarkdown(markdown)
    .children.filter((node) => node.type === 'paragraph')
    .map((node) => toString(node, { includeHtml: false }).replace(/\s+/g, ' ').trim())
    .find((text) => text !== '');
}

module.exports = async function describePage({ defaultParseFrontMatter, ...file }) {
  const page = await defaultParseFrontMatter(file);
  const text = await firstParagraph(page.content);
  // A page without a paragraph keeps the description of Docusaurus.
  if (text) page.frontMatter.description ??= shorten(text);
  return page;
};
