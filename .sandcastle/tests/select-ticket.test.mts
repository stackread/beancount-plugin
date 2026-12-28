import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Issue } from '../src/github.mts';
import { planTickets } from '../src/select-ticket.mts';
import { FakeGitHub } from './fakes/fake-github.mts';

const READY = ['ready-for-agent'];

/** The spec #1 with tickets. `blockers` is in the text and in GitHub. */
function repository(tickets: (Partial<Issue> & { number: number; blockers?: number[] })[]): FakeGitHub {
  const github = new FakeGitHub();
  for (const { blockers = [], ...ticket } of tickets) {
    github.add({ labels: READY, body: `## Blocked by\n\n${blockers.map((n) => `- #${n}`).join('\n')}\n`, ...ticket }, 1);
    github.blockers.set(ticket.number, blockers);
  }
  return github;
}

/** The numbers of the tickets that the main file can build. */
async function free(github: FakeGitHub, owners: Record<string, number> = {}): Promise<number[]> {
  return (await planTickets(1, github, owners)).filter(({ waits }) => waits === null).map(({ ticket }) => ticket.number);
}

test('only an open ticket with "ready-for-agent" and without "blocked-for-agent" is selected', async () => {
  const github = repository([
    { number: 2, state: 'closed' },
    { number: 3, labels: [] },
    { number: 4, labels: ['ready-for-agent', 'blocked-for-agent'] },
    { number: 5, labels: ['blocked-for-agent'] },
    { number: 6 },
    { number: 7 },
  ]);
  assert.deepEqual(await free(github), [6, 7]);
});

test('each blocker must be "In review" or closed, also a blocker outside the spec', async () => {
  const github = repository([
    { number: 2, labels: [], status: 'In review' },
    { number: 3, labels: [], status: 'In progress' },
    { number: 4, blockers: [2, 8] },
    { number: 5, blockers: [2, 3] },
    { number: 6, blockers: [9] },
  ]);
  github.add({ number: 8, state: 'closed', status: 'Done' });
  github.add({ number: 9 });
  assert.deepEqual(await free(github), [4]);
  const plans = await planTickets(1, github, {});
  assert.deepEqual(plans.map(({ blockers }) => blockers), [
    [], [], ['#2 (In review)', '#8 (closed)'], ['#2 (In review)', '#3 (In progress)'], ['#9 (Backlog)'],
  ]);
  assert.equal(plans[3]!.waits, 'it waits for #3');
});

test('different blockers in the text and in GitHub stop the build', async () => {
  const github = repository([{ number: 2, blockers: [3] }, { number: 3 }]);
  github.blockers.set(2, []);
  await assert.rejects(free(github), /#2 differ.*"Blocked by": #3\. .*GitHub: none/);
  github.blockers.set(2, [3]);
  github.change(2, { body: '' });
  await assert.rejects(free(github), /"Blocked by": none\. .*GitHub: #3/);
  // A ticket that is not released can still be incomplete.
  github.change(2, { labels: [] });
  assert.deepEqual(await free(github), [3]);
});

test('a blocker that the program cannot compare stops the build', async () => {
  for (const text of ['other/repo#4', 'https://github.com/o/r/issues/4']) {
    const github = repository([{ number: 2, body: `## Blocked by\n\n- ${text}\n` }]);
    await assert.rejects(free(github), /Write only "#<n>"/);
  }
});

test('in the order of class 3, the owner comes first, also against "Blocked by"', async () => {
  const github = repository([{ number: 2 }, { number: 3, blockers: [2] }, { number: 4 }]);
  const owners = { 2: 3, 4: 3 };
  assert.deepEqual(await free(github, owners), [3]);
  assert.deepEqual((await planTickets(1, github, owners))[0]!.blockers, ['#3 (Backlog, owner)']);
  github.change(3, { labels: [], status: 'In review' });
  assert.deepEqual(await free(github, owners), [2, 4]);
});
