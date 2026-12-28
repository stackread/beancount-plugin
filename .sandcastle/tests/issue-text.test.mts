import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockersOf, sectionOf, selectsSandcastle } from '../src/issue-text.mts';

test('a section ends at the next heading of the same level, not in a code block', () => {
  const body = '# T\n\n## A\none\n### Sub\ntwo\n```\n## B\n```\nthree\n## B\nfour\n';
  assert.equal(sectionOf(body, 'A'), 'one\n### Sub\ntwo\n```\n## B\n```\nthree');
  assert.equal(sectionOf(body, 'B'), 'four\n');
  assert.equal(sectionOf(body, 'C'), '');
});

test('only a line of its own in the section "Tickets" selects Sandcastle', () => {
  for (const line of ['Build: Sandcastle', '- Build: Sandcastle', 'Build: Sandcastle.']) {
    assert.equal(selectsSandcastle(`## Tickets\n\n${line}\n\n- #1\n`), true, line);
  }
  assert.equal(selectsSandcastle('## Goal\n\nBuild: Sandcastle\n\n## Tickets\n\n- #1\n'), false);
  assert.equal(selectsSandcastle('## Tickets\n\nA line "Build: Sandcastle" selects it.\n'), false);
  assert.equal(selectsSandcastle('## Tickets\n\nBuild: Sandcastle later\n'), false);
});

test('the blockers are the issues of this repository in "Blocked by", each one time', () => {
  const body = '## Goal\n\n#1\n\n## Blocked by\n\n- #2: its code, see #3.\n- #2\n- owner/repo#4\n\n## Rules\n\n#5\n';
  assert.deepEqual(blockersOf(body), [2, 3]);
  assert.deepEqual(blockersOf('no section #9'), []);
});
