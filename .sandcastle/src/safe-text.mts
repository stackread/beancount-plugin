// Makes a text safe before it goes to GitHub: a title, a body, a comment or a commit message. An
// agent or an issue can hold text that GitHub reads as a command.

const CUT_NOTE = '\n\n(The text was too long. The rest is missing.)';

// GitHub closes an issue for one of these words before a reference to the issue.
const CLOSING_WORD = /^(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)$/i;
const REFERENCE = [
  String.raw`#\d`,
  String.raw`GH-\d`,
  String.raw`[\w.-]{1,100}/[\w.-]{1,100}#\d`,
  String.raw`https?://\S{1,300}/(?:issues|pull)/\d`,
].join('|');
// The parts of a text that matter for a closing word: a reference, a tag, a word, the end of a
// sentence. An address in "<" and ">" is a reference, not a tag. Each repetition has a limit, so that a planted text does not cost much time.
const TOKEN = new RegExp(`(?<reference>${REFERENCE})|(?<tag></?[a-z][a-z0-9]{0,20}(?:\\s[^<>]{0,300})?>)|(?<word>[\\p{L}\\p{N}]+)|[.!?;]`, 'giu');

/**
 * Returns the text with at most `limit` characters and without these parts:
 * - a mention: "@name" becomes "name", also in code and in an address;
 * - a closing word before a reference: "Fixes #12" becomes "#12";
 * - the word "Claude": it becomes "agent", also in a path (decision Q14 of spec #514);
 * - characters that a reader does not see, and hidden comments: they can hide one of the parts above.
 */
export function safeText(text: string, limit: number): string {
  if (!Number.isInteger(limit) || limit <= CUT_NOTE.length) {
    throw new RangeError(`The limit must be an integer above ${CUT_NOTE.length}.`);
  }
  // Without this first cut, a very long text costs much time in the loop below.
  let current = text.slice(0, limit + 1);
  const isLong = text.length > limit;
  // The removal of one part can put the letters of another part together. So repeat until
  // nothing changes. Each pass after the first removes characters, so the loop ends.
  for (let before = ''; before !== current; ) {
    before = current;
    current = replaceParts(current);
  }
  if (!isLong && current.length <= limit) return current;
  return cut(current, limit - CUT_NOTE.length) + CUT_NOTE;
}

function replaceParts(text: string): string {
  return removeClosingWords(
    text
      .replace(/\r\n?/g, '\n')
      .replace(/[^\P{C}\n\t]/gu, '')
      // An entity such as "&#64;" is another way to write "@".
      .replace(/&(?!(?:amp|lt);)(?=#?[a-z0-9]+;)/gi, '&amp;')
      .replaceAll('<!--', '&lt;!--')
      .replace(/claude/gi, 'agent')
      .replace(/@+([a-z0-9])?/gi, (all, next?: string) => next ?? all),
  );
}

/**
 * Removes each closing word that stands before a reference. Marks and tags can be between them, for
 * example "Fixes: **#12**". Another word or the end of a sentence separates them.
 */
function removeClosingWords(text: string): string {
  let result = '';
  let copied = 0;
  let waiting: { start: number; end: number }[] = [];
  for (const match of text.matchAll(TOKEN)) {
    const { reference, tag, word } = match.groups!;
    if (reference !== undefined) {
      for (const { start, end } of waiting) {
        result += text.slice(copied, start);
        copied = end;
        while (/[ \t:]/.test(text.charAt(copied))) copied += 1;
      }
      waiting = [];
    } else if (word !== undefined && CLOSING_WORD.test(word)) {
      waiting.push({ start: match.index, end: match.index + word.length });
    } else if (tag === undefined) {
      waiting = [];
    }
  }
  return result + text.slice(copied);
}

/** The first `length` characters, without half of a character at the end. */
function cut(text: string, length: number): string {
  return text.slice(0, length).replace(/[\uD800-\uDBFF]$/, '');
}
