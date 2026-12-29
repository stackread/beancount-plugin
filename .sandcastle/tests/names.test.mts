import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isWorkBranch, readTicketBranch, slugOf, specBranchName, ticketBranchName } from '../src/names.mts';

test('a slug has at most 5 words, only safe characters and no "claude"', () => {
  assert.equal(slugOf('Spec: Build one spec with Sandcastle beside it'), 'build-one-spec-with-sandcastle');
  assert.equal(slugOf('Größe & Jänner: `$(rm)` ../x'), 'grosse-janner-rm-x');
  assert.equal(slugOf('Ask Claude about CLAUDE.md'), 'ask-agent-about-agent-md');
  assert.equal(slugOf('…'), 'work');
  assert.ok(slugOf('x'.repeat(300)).length <= 50);
});

test('the name of a work branch gives the ticket and the round', () => {
  assert.equal(specBranchName(10, 'Spec: A page'), 'spec/10-a-page');
  const name = ticketBranchName(12, 'Page r2', 3);
  assert.equal(name, 'sandcastle/ticket-12-page-r2-r3');
  assert.deepEqual(readTicketBranch(name), { ticket: 12, round: 3 });
  for (const other of ['ticket/12-page', 'sandcastle/ticket-12-page', 'x/sandcastle/ticket-12-a-r1']) {
    assert.equal(readTicketBranch(other), null);
  }
});

test('only a branch of the main file is a work branch', () => {
  const others = ['main', 'spec/10-a', 'sandcastle/other', 'sandcastle/ticket-1/../../main', 'sandcastle/fragment-1x'];
  for (const name of others) assert.equal(isWorkBranch(name), false);
  assert.equal(isWorkBranch('sandcastle/fragment-10'), true);
  assert.equal(isWorkBranch('sandcastle/ticket-12-a-r1'), true);
});
