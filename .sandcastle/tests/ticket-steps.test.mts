import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { finishTicket, sendTicketBack, startTicket, stopTicket } from '../src/ticket-steps.mts';
import { createWorld, openTicket } from './build-world.mts';

test('build: "In progress", and the label stays', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  await startTicket(world.github, state, 11);
  assert.equal(world.show(11), 'ready-for-agent, In progress');
});

test('merged: the merge with a safe text, "In review", and no label', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  world.github.change(11, { title: 'Fixes #3 for @team' });
  const open = await openTicket(world, state, world.github.issue(11));
  world.github.writes.length = 0;
  await finishTicket(world, state, world.github.issue(11), open);
  assert.equal(world.show(11), 'none, In review');
  assert.deepEqual(world.github.writes, [
    `merge ${open.head}: #3 for team (#${open.number}) | Ticket #11 of spec #10, round 1.`,
    'status 11 In review',
    'label 11 -ready-for-agent',
  ]);
});

test('merged: a commit that did not pass the gates is an error', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  const open = await openTicket(world, state, world.github.issue(11), false);
  await assert.rejects(finishTicket(world, state, world.github.issue(11), open), /did not pass the gates/);
  assert.equal(world.show(11), 'ready-for-agent, In progress');
});

test('merged: a commit with a wrong author, message or check stops, also at the next start', async (t) => {
  for (const [merge, message] of [
    [{ verified: false }, /GitHub did not verify it/],
    [{ author: 'stranger' }, /its author is "stranger", not "dev"/],
    [{ trailer: '\n\nCo-authored-by: x <x@example.com>' }, /its message has a line of an agent/],
  ] as const) {
    const world = createWorld(t);
    const { state } = await world.start();
    const open = await openTicket(world, state, world.github.issue(11));
    Object.assign(world.github.merge, merge);
    await assert.rejects(finishTicket(world, state, world.github.issue(11), open), message);
    assert.equal(world.show(11), 'ready-for-agent, In progress');
    await assert.rejects(world.start(), 'verified' in merge ? /did not verify/ : message);
    assert.equal(world.show(11), 'ready-for-agent, In progress');
  }
});

test('merged: the local work branch is gone', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  const open = await openTicket(world, state, world.github.issue(11));
  world.git.branches.push(`${open.head}0`);
  await finishTicket(world, state, world.github.issue(11), open);
  assert.deepEqual(world.git.branches, [`${open.head}0`]);
});

test('sent back: "Todo", with the label', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  world.github.change(11, { labels: [], status: 'In review' });
  await sendTicketBack(world.github, state, 11);
  assert.equal(world.show(11), 'ready-for-agent, Todo');
});

test('stopped: the label "ready-for-agent" goes before "blocked-for-agent" comes', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  await startTicket(world.github, state, 11);
  world.github.writes.length = 0;
  await stopTicket(world.github, state, 11, null);
  assert.equal(world.show(11), 'blocked-for-agent, Todo');
  assert.deepEqual(world.github.writes, ['label 11 -ready-for-agent', 'status 11 Todo', 'label 11 +blocked-for-agent']);
});

test('a status that GitHub did not take is an error, and a closed ticket stays closed', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  world.github.setStatus = async () => {};
  await assert.rejects(startTicket(world.github, state, 11), /status of ticket #11 is "Todo" after a change to "In progress"/);
  assert.equal(world.saved().ticket(11).done, false);
  world.github.change(12, { state: 'closed' });
  await assert.rejects(startTicket(world.github, state, 12), /#12 is not open/);
});

test('the state file is written before and after each step', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  const seen: unknown[] = [];
  const read = () => JSON.parse(readFileSync(join(world.folder, 'state-10.json'), 'utf8')).tickets[11];
  world.github.onWrite = () => seen.push([read().step, read().done]);
  await startTicket(world.github, state, 11);
  seen.push([read().step, read().done]);
  assert.deepEqual(seen, [['build', false], ['build', true]]);
});

test('the tries and the passed commit count only for their round', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  await startTicket(world.github, state, 11);
  state.changeTicket(11, { tries: 2, passedSha: 'a' });
  await startTicket(world.github, state, 11);
  assert.deepEqual([state.ticket(11).tries, state.ticket(11).passedSha], [2, null]);
  state.change({ round: 2 });
  await startTicket(world.github, state, 11);
  assert.deepEqual([state.ticket(11).tries, state.ticket(11).round], [0, 2]);
});
