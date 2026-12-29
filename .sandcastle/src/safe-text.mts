// Makes a text safe before it goes to GitHub: a title, a body, a comment or a commit message. An
// agent or an issue can hold text that GitHub reads as a command.

const CUT_NOTE = '\n\n(The text was too long. The rest is missing.)';

// GitHub closes an issue for one of these words before a reference to the issue.
const CLOSING_WORD = /^(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)$/i;
const REFERENCE = [
  String.raw`#\d`,
  String.raw`GH-\d`,
  String.raw`[\w.-]{1,100}/[\w.-]{1,100}#\d`,
  // An address of an issue has many forms, for example with a port or with a code such as "%69". So
  // each web address counts.
  String.raw`(?:https?://|www\.|github\.com)\S`,
].join('|');
// The parts of a text that matter for a closing word: a reference, an entity for a mark, a word, the
// end of a sentence. Each repetition has a limit, so that a planted text does not cost much time.
const tokenOf = (reference: string) =>
  new RegExp(`(?<reference>${reference})|(?<mark>&(?:amp|lt);|!(?=\\[))|(?<word>[\\p{L}\\p{N}]+)|[.!?;]`, 'giu');
const TOKEN = tokenOf(REFERENCE);
// A Markdown link has many forms: "[bug](address)", "[bug][1]", an image. So in a text with a web
// address or a path of an issue, each "[" counts as a reference.
const LINK_ADDRESS = /https?:\/\/|www\.|github\.com|(?:issues|pull)\/\d/i;
const TOKEN_WITH_LINKS = tokenOf(`${REFERENCE}|\\[`);

/**
 * Returns the text with at most `limit` characters and without these parts:
 * - a mention: "@name" becomes "name", also in code and in an address;
 * - a closing word before a reference: "Fixes #12" becomes "#12". Each web address is a
 *   reference too, and each "[" in a text with a web address or a path of an issue;
 * - the word "Claude": it becomes "agent", also in a path (decision Q14 of spec #514);
 * - characters that a reader does not see: they can hide one of the parts above;
 * - HTML tags and comments: they stay as visible text, "<b>" becomes "&lt;b>", also in code.
 */
export function safeText(text: string, limit: number): string {
  if (!Number.isInteger(limit) || limit <= CUT_NOTE.length) {
    throw new RangeError(`The limit must be an integer above ${CUT_NOTE.length}.`);
  }
  // Without this first cut, a very long text costs much time in the loop below.
  let current = text.slice(0, limit + 1);
  const isLong = text.length > limit;
  // The removal of one part can put the letters of another part together. So repeat until
  // nothing changes. Each pass removes characters or escapes a mark. An escaped mark does not
  // change again, so the loop ends.
  for (let before = ''; before !== current; ) {
    before = current;
    current = replaceParts(current);
  }
  if (!isLong && current.length <= limit) return current;
  return cut(current, limit - CUT_NOTE.length) + CUT_NOTE;
}

const TITLE_LENGTH = 200;
// A mark can become longer: "<" becomes "&lt;".
const TITLE_LIMIT = 5 * TITLE_LENGTH;

/** One line for the title of an issue, a pull request or a commit. A long title loses its end. */
export function safeTitle(text: string, fallback: string): string {
  const line = cut(text.replace(/\s+/g, ' '), TITLE_LENGTH);
  return safeText(line, TITLE_LIMIT).trim() || fallback;
}

function replaceParts(text: string): string {
  const withoutClosingWords = removeClosingWords(
    text
      .replace(/\r\n?/g, '\n')
      .replace(/[^\P{C}\n\t]|\p{Default_Ignorable_Code_Point}/gu, '')
      // An entity such as "&#64;" is another way to write "@".
      .replace(/&(?!(?:amp|lt);)(?=#?[a-z0-9]+;)/gi, '&amp;')
      .replace(/claude/gi, 'agent')
      .replace(/@+([a-z0-9])?/gi, (all, next?: string) => next ?? all),
  );
  // After this, no tag is between a closing word and a reference: the reader sees its text there.
  return withoutClosingWords.replace(/<(?=[a-z/!?])(?!https?:\/\/)/gi, '&lt;');
}

/**
 * Removes each closing word that stands before a reference. Marks can be between them, for example
 * "Fixes: **#12**". Another word or the end of a sentence separates them.
 */
function removeClosingWords(text: string): string {
  let result = '';
  let copied = 0;
  let waiting: { start: number; end: number }[] = [];
  const token = LINK_ADDRESS.test(text) ? TOKEN_WITH_LINKS : TOKEN;
  for (const match of text.matchAll(token)) {
    const { reference, mark, word } = match.groups!;
    if (reference !== undefined) {
      for (const { start, end } of waiting) {
        result += text.slice(copied, start);
        copied = end;
        while (/[ \t:]/.test(text.charAt(copied))) copied += 1;
      }
      waiting = [];
    } else if (word !== undefined && CLOSING_WORD.test(word)) {
      waiting.push({ start: match.index, end: match.index + word.length });
    } else if (mark === undefined) {
      waiting = [];
    }
  }
  return result + text.slice(copied);
}

/** The first `length` characters, without half of a character at the end. */
function cut(text: string, length: number): string {
  return text.slice(0, length).replace(/[\uD800-\uDBFF]$/, '');
}
