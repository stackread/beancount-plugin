// Search words in the index of the built docs site, as the search field of the site does it.
// Usage: node search_words.js <build folder>, with a JSON list of words on stdin.
// Output: a JSON object: word -> addresses of the entries that match, or null for a word that the
// search ignores in each text, for example "the".

const fs = require('fs');
const path = require('path');

const build = process.argv[2];
const lunr = require(require.resolve('lunr', { paths: [path.join(__dirname, '../../docs-site')] }));

const read = (prefix) => {
  const [name] = fs.readdirSync(build).filter((file) => file.startsWith(prefix));
  return JSON.parse(fs.readFileSync(path.join(build, name), 'utf8'));
};
const { searchDocs } = read('search-doc-');
const index = lunr.Index.load(read('lunr-index-'));

const search = (word) =>
  lunr.stopWordFilter(new lunr.Token(word.toLowerCase()))
    ? index.query((query) => query.term(lunr.tokenizer(word))).map(({ ref }) => searchDocs[ref].url)
    : null;

const words = JSON.parse(fs.readFileSync(0, 'utf8'));
process.stdout.write(JSON.stringify(Object.fromEntries(words.map((word) => [word, search(word)]))));
