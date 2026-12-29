import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeText, safeTitle } from '../src/safe-text.mts';

const LIMIT = 60_000;

for (const [name, input, output] of [
  ['a plain text does not change', 'Fix the test.\n\n- a fix: `x > 1`\t& more &amp; é 🎉', undefined],
  ['a mention', 'Ask @b0r1sp, @org/team and @@you', 'Ask b0r1sp, org/team and you'],
  ['a mention with an entity', '&#64;you &commat;you', '&amp;#64;you &amp;commat;you'],
  ['a mention with a hidden character', '@\u200byou', 'you'],
  ['a closing word', 'Closes #1, FIXES: #2 and resolved GH-3', '#1, #2 and GH-3'],
  ['a closing word before an address', 'fix owner/repo#4 close https://github.com/o/r/issues/5', 'owner/repo#4 https://github.com/o/r/issues/5'],
  ['a closing word before an address without https', 'resolves www.github.com/o/r/issues/5', 'www.github.com/o/r/issues/5'],
  ['a closing word before other forms of an address', 'Fixes github.com/o/r/issues/5 fix https://github.com/o/r/%69ssues/5', 'github.com/o/r/issues/5 https://github.com/o/r/%69ssues/5'],
  ['a closing word before a Markdown link', 'Fixes [the bug](https://github.com/o/r/issues/5)', '[the bug](https://github.com/o/r/issues/5)'],
  ['a closing word before a Markdown link with marks', 'closes: **[a [b]\nc]( <www.github.com/o/r/pull/5>)**', '**[a [b]\nc]( &lt;www.github.com/o/r/pull/5>)**'],
  ['a closing word before a Markdown link with a definition', 'Fixes [the bug][1], fix [it]\n\n[1]: https://github.com/o/r/issues/5', '[the bug][1], [it]\n\n[1]: https://github.com/o/r/issues/5'],
  ['a closing word before other forms of a link', 'Fixes [a\\]b](x/issues/5) fix [the [x [y]] bug](x/issues/5) close ![i](x) [bug](x/pull/5)', '[a\\]b](x/issues/5) [the [x [y]] bug](x/issues/5) ![i](x) [bug](x/pull/5)'],
  ['a text in brackets without a definition', 'Fix [the list][1]', undefined],
  ['a closing word in the text of a Markdown link', '[fixes #6](../issues/5)', '[#6](../issues/5)'],
  ['a Markdown link to another page', 'Fix [the page](https://example.com/a), a fix for it', '[the page](https://example.com/a), a fix for it'],
  ['a closing word before an address with a port, a dot or a code', 'Fixes https://github.com:443/o/r/%69ssues/5 fix https://github.com./o/r/issues/5 close [it](https://github%2ecom/o/r/%69ssues/5)', 'https://github.com:443/o/r/%69ssues/5 https://github.com./o/r/issues/5 [it](https://github%2ecom/o/r/%69ssues/5)'],
  ['a closing word with marks', '_fixes_ **#6** Closed\n#7', '__ **#6** \n#7'],
  ['a tag', 'Fixes <b>#7</b>', 'Fixes &lt;b>#7&lt;/b>'],
  ['a tag with a hyphen or with ">" in it', 'Fixes <my-tag>#7 fix <b title="x>y">#8', 'Fixes &lt;my-tag>#7 fix &lt;b title="x>y">#8'],
  ['a comparison', '1 < 2 <3', undefined],
  ['a closing word before an entity', 'Fixes &lt;#7 fix <owner/repo#8>', '&lt;#7 &lt;owner/repo#8>'],
  ['a closing word before an address in brackets', 'Fixes <https://github.com/o/r/issues/5> closes <#12>', '<https://github.com/o/r/issues/5> <#12>'],
  ['two closing words', 'fix closes #8', '#8'],
  ['a word before the end of an earlier sentence', 'This is a fix. #9 is open.', undefined],
  ['a word that holds a closing word', 'The prefix #9', undefined],
  ['the word Claude', 'Claude wrote CLAUDE.md and .claude/', 'agent wrote agent.md and .agent/'],
  ['the word Claude with a hidden character', 'Cl\u00adau\u200bd\ufe0fe\u034f', 'agent'],
  ['a hidden comment', 'a <!-- secret --> b', 'a &lt;!-- secret --> b'],
  ['line ends', 'a\r\nb\rc', 'a\nb\nc'],
] as const) {
  test(`safe text: ${name}`, () => {
    assert.equal(safeText(input, LIMIT), output ?? input);
  });
}

test('a safe text does not change again', () => {
  for (const text of ['@&#64;x fixfixes #1 fixes #2 <!--<!--', 'fix @closes @claude #1', '&&#64;amp;']) {
    const once = safeText(text, LIMIT);
    assert.equal(safeText(once, LIMIT), once);
  }
});

test('a long text is cut to the limit, with a note', () => {
  const result = safeText('🎉'.repeat(500), 101);
  assert.ok(result.length <= 101);
  assert.match(result, /^(🎉)+\n\n\(The text was too long/u);
  assert.equal(safeText('x'.repeat(101), 101), 'x'.repeat(101));
  // The replacement of a part can make a text longer than the limit.
  assert.ok(safeText('&#64;'.repeat(20), 100).length <= 100);
  assert.throws(() => safeText('x', 0), RangeError);
});

test('a planted text does not need much time', () => {
  const start = performance.now();
  for (const part of ['fix ', 'fix #', '<', '<>', '&#64;', '@', 'fix <', 'fix a/', 'fix https://x/', 'https://x/', 'a/', 'fix #1 ', '[', '[a', '[]', '[a](', 'fix [a](x', '[a](www.', ']: x', '[a]: ']) {
    safeText(part.repeat(LIMIT), LIMIT);
  }
  assert.ok(performance.now() - start < 3_000);
});

test('a title is one safe line with a limit', () => {
  assert.equal(safeTitle('Fixes #3\nfor @team ', 'x'), '#3 for team');
  assert.equal(safeTitle(' \u200b', 'Ticket #1'), 'Ticket #1');
  assert.equal(safeTitle('a'.repeat(300), 'x'), 'a'.repeat(200));
  assert.doesNotMatch(safeTitle('<a'.repeat(200), 'x'), /\n/);
});
