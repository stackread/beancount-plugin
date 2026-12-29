import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blockersOf, machineRoundOf, releaseImpactOf, sectionOf, selectsSandcastle } from '../src/issue-text.mts';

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

test('the level of the release is one clear word in the section "Classification"', () => {
  const read = (line: string) => releaseImpactOf(`## Classification\n\n${line}\n\n## Design\n`);
  assert.equal(read('- Release impact: none. No file changes.'), 'none');
  assert.equal(read('Release impact: major \u2014 a command is gone'), 'major');
  for (const line of ['', '- Release impact: <none | patch>', '- Release impact: patch | minor', '- Release impact: big']) {
    assert.equal(read(line), null, line);
  }
  assert.equal(releaseImpactOf('## Goal\n\n- Release impact: patch\n'), null);
});

test('only the fixed first line of a comment gives a round', () => {
  assert.equal(machineRoundOf('Machine text: finding of the CI, round 2\n\nround 5'), 2);
  for (const text of ['> Machine text: x, round 2', 'text\nMachine text: x, round 2', 'Machine text: x\nround 2', 'Machine text: x, round 200']) {
    assert.equal(machineRoundOf(text), null, text);
  }
});
