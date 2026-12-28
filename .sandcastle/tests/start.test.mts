import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { finishTicket, sendTicketBack, startTicket, stopTicket } from '../src/ticket-steps.mts';
import { buildAll, createWorld, DEVELOPER, openTicket, SPEC, SPEC_BRANCH, specBody, type World } from './build-world.mts';

const FRAGMENT = 'changelog.d/10.md';
const mergesOf = (world: World, ticket: number) =>
  world.github.writes.filter((call) => call.startsWith(`merge sandcastle/ticket-${ticket}-`)).length;

class Kill extends Error {}

/** Runs the action and stops it when a call that changes something matches. */
async function killAt(world: World, stop: (call: string) => boolean, action: () => Promise<unknown>): Promise<boolean> {
  const onWrite = (call: string) => {
    if (stop(call)) throw new Kill(call);
  };
  world.github.onWrite = onWrite;
  world.git.onWrite = onWrite;
  try {
    await action();
    return false;
  } catch (error) {
    if (!(error instanceof Kill)) throw error;
    return true;
  } finally {
    world.github.onWrite = () => {};
    world.git.onWrite = () => {};
  }
}

test('a start creates the spec branch from main and the fragment through a pull request', async (t) => {
  const world = createWorld(t);
  const { github, folder } = world;
  const main = github.tip('main');
  const { state, specBranch } = await world.start();

  assert.equal(specBranch, SPEC_BRANCH);
  assert.equal(github.branches.get(SPEC_BRANCH)![0]!.sha, main);
  assert.deepEqual(github.files.get(github.tip(SPEC_BRANCH)), { [FRAGMENT]: 'Impact: minor\n' });
  assert.deepEqual(github.writes, [
    `branch ${SPEC_BRANCH}`,
    'branch sandcastle/fragment-10',
    `file ${FRAGMENT} on sandcastle/fragment-10: Add the changelog fragment of spec #10`,
    `open sandcastle/fragment-10 into ${SPEC_BRANCH}`,
    'merge sandcastle/fragment-10: Add the changelog fragment of spec #10 | Impact: minor.',
  ]);
  assert.equal(state.state.round, 1);
  assert.deepEqual(readdirSync(folder).sort(), ['state-10.json']);

  // A second start finds everything and changes nothing.
  github.writes.length = 0;
  await world.start();
  assert.deepEqual(github.writes, []);
});

test('a spec without a release impact gets no fragment', async (t) => {
  const world = createWorld(t, 'none');
  await world.start();
  assert.deepEqual(world.github.writes, [`branch ${SPEC_BRANCH}`]);
});

test('a spec with an unclear release impact is refused before a change', async (t) => {
  for (const impact of ['<none | patch | minor | major>', 'none | patch', 'large', 'none\n- Release impact: minor']) {
    const world = createWorld(t, impact);
    await assert.rejects(world.start(), /needs one line "Release impact/, impact);
    assert.deepEqual([world.github.writes, readdirSync(world.folder)], [[], []]);
  }
});

test('an existing spec branch is used as it is, also with another slug', async (t) => {
  const world = createWorld(t, 'none');
  const tip = world.github.commit('spec/10-old-title', {});
  assert.equal((await world.start()).specBranch, 'spec/10-old-title');
  assert.equal(world.github.tip('spec/10-old-title'), tip);
  assert.deepEqual(world.github.writes, []);
});

test('a commit that GitHub did not verify, or a second spec branch, stops the start', async (t) => {
  const world = createWorld(t);
  const sha = world.github.commit(SPEC_BRANCH, {}, false);
  world.github.commit(SPEC_BRANCH, {});
  await assert.rejects(world.start(), new RegExp(`did not verify[^]*\\n${sha}$`));
  world.github.commit('spec/10-other', {});
  await assert.rejects(world.start(), /more than one spec branch: spec\/10-a-new-page, spec\/10-other/);
  assert.deepEqual(world.github.writes, []);
});

// The rows of the table "State at the start" of spec #514.

for (const [call, before] of [
  ['merge', 'ready-for-agent, In progress'],
  ['status 11 In review', 'ready-for-agent, In review'],
] as const) {
  for (const withState of [true, false]) {
    test(`merged, but the label or the status is old: killed after "${call}", state file: ${withState}`, async (t) => {
      const world = createWorld(t);
      const { state } = await world.start();
      const open = await openTicket(world, state, world.github.issue(11));
      const finish = () => finishTicket(world.github, state, world.github.issue(11), open);
      assert.equal(await killAt(world, (found) => found.startsWith(call), finish), true);
      assert.equal(world.show(11), before);
      if (!withState) world.loseState();

      await world.start();
      assert.equal(world.show(11), 'none, In review');
      assert.equal(mergesOf(world, 11), 1);
      assert.equal(world.saved().state.round, 1);
    });
  }
}

test('an open pull request with a commit that passed the gates is merged', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  await openTicket(world, state, world.github.issue(11));
  await world.start();
  assert.equal(world.show(11), 'none, In review');
  assert.equal(mergesOf(world, 11), 1);
});

test('an open pull request with another commit is closed, and the ticket is built again', async (t) => {
  for (const passed of [true, false]) {
    const world = createWorld(t);
    const { state } = await world.start();
    const open = await openTicket(world, state, world.github.issue(11), passed);
    if (passed) world.github.pullRequests.at(-1)!.headSha = world.github.commit(open.head);
    await world.start();
    assert.equal(world.github.pullRequests.at(-1)!.state, 'closed');
    assert.equal(world.github.branches.has(open.head), false);
    assert.deepEqual(world.git.branches, []);
    assert.equal(mergesOf(world, 11), 0);
    await buildAll(world);
    assert.equal(world.show(12), 'none, In review');
  }
});

test('a local work branch of this round is deleted, and no other branch', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  await startTicket(world.github, state, 11);
  state.changeTicket(11, { tries: 2 });
  world.git.branches = ['sandcastle/ticket-11-first-r1', 'sandcastle/ticket-11-first-r2', 'sandcastle/ticket-110-x-r1'];
  await world.start();
  assert.deepEqual(world.git.branches, ['sandcastle/ticket-11-first-r2', 'sandcastle/ticket-110-x-r1']);
  // A start does not reset a counter.
  assert.equal(world.saved().ticket(11).tries, 2);
});

test('without a state file, the round comes from the newest machine comment', async (t) => {
  const world = createWorld(t);
  world.github.commit(SPEC_BRANCH);
  const comment = (round: number, createdAt: string, author = DEVELOPER) => ({
    author,
    createdAt,
    body: `Machine text: finding of the CI, round ${round}\n\nThe test fails.`,
  });
  world.github.comments.set(11, [
    comment(2, '2026-12-28T12:00:00Z'),
    comment(1, '2026-12-28T10:00:00Z'),
    comment(5, '2026-12-28T13:00:00Z', 'stranger'),
    { author: DEVELOPER, createdAt: '2026-12-28T14:00:00Z', body: 'I read "Machine text: x, round 4".' },
  ]);
  // Without the pull request to main, no round ended.
  await world.start();
  assert.equal(world.saved().state.round, 1);

  world.loseState();
  world.github.pullRequests.push({ number: 99, state: 'open', head: SPEC_BRANCH, headSha: '', base: 'main', title: '', body: '' });
  await world.start();
  assert.equal(world.saved().state.round, 2);
});

test('without a state file, a finding on a merged ticket shows that it was sent back', async (t) => {
  const world = createWorld(t);
  await buildAll(world);
  world.github.pullRequests.push({ number: 99, state: 'open', head: SPEC_BRANCH, headSha: '', base: 'main', title: '', body: '' });
  const body = 'Machine text: finding of the CI, round 1';
  world.github.comments.set(11, [{ author: DEVELOPER, createdAt: '2026-12-28T12:00:00Z', body }]);
  // Its second build started, but it has no branch yet.
  world.github.change(11, { labels: ['ready-for-agent'], status: 'In progress' });
  world.loseState();
  await world.start();
  assert.equal(world.show(11), 'ready-for-agent, In progress');
  assert.equal(world.saved().state.round, 2);
});

test('a ticket of an earlier round that a person sent back starts a new round', async (t) => {
  const world = createWorld(t);
  await buildAll(world);
  world.github.change(11, { labels: ['ready-for-agent'], status: 'Todo' });
  await buildAll(world);
  world.github.change(12, { labels: ['ready-for-agent'], status: 'Todo' });
  await world.start();
  await buildAll(world);
  assert.equal(world.saved().state.round, 3);
  assert.equal(mergesOf(world, 12), 2);
});

test('without a state file, a pull request of a later round shows the round', async (t) => {
  const world = createWorld(t);
  world.github.commit(SPEC_BRANCH);
  world.github.pullRequests.push({ number: 99, state: 'merged', head: 'sandcastle/ticket-11-first-r4', headSha: '', base: SPEC_BRANCH, title: '', body: '' });
  world.github.change(11, { labels: [], status: 'In review' });
  assert.equal((await world.start()).state.state.round, 4);
});

test('without a state file, a branch of a later round shows the round', async (t) => {
  for (const place of ['local', 'GitHub']) {
    const world = createWorld(t);
    await buildAll(world);
    // A person sent the ticket back, and the main file started its second build.
    world.github.change(11, { labels: ['ready-for-agent'], status: 'In progress' });
    if (place === 'local') world.git.branches.push('sandcastle/ticket-11-first-r2');
    else world.github.commit('sandcastle/ticket-11-first-r2');
    world.loseState();
    await world.start();
    assert.equal(world.saved().state.round, 2, place);
    assert.equal(world.show(11), 'ready-for-agent, In progress');
  }
});

test('a ticket with "blocked-for-agent" stays as it is, with its work', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  const open = await openTicket(world, state, world.github.issue(11));
  await stopTicket(world.github, state, 11, null);
  world.github.writes.length = 0;
  await world.start();
  assert.equal(world.show(11), 'blocked-for-agent, Todo');
  assert.deepEqual(world.github.writes, []);
  assert.deepEqual(world.git.branches, [open.head]);
});

// The states that the table does not name, but that a kill or a person can make (finding F7).

test('a stop and a send-back go on after a kill', async (t) => {
  for (const [action, end] of [
    ['stop', 'blocked-for-agent, Todo'],
    ['send-back', 'ready-for-agent, Todo'],
  ] as const) {
    for (let at = 1; ; at += 1) {
      const world = createWorld(t);
      const { state } = await world.start();
      await finishTicket(world.github, state, world.github.issue(11), await openTicket(world, state, world.github.issue(11)));
      if (action === 'send-back') state.change({ round: 2 });
      else world.github.change(11, { labels: ['ready-for-agent'] });
      let calls = 0;
      const step = () =>
        action === 'stop' ? stopTicket(world.github, state, 11, 'a test') : sendTicketBack(world.github, state, 11);
      if (!(await killAt(world, () => (calls += 1) === at, step))) break;
      await world.start();
      assert.equal(world.show(11), end, `${action} ${at}`);
      assert.equal(world.saved().state.round, action === 'stop' ? 1 : 2);
      if (action === 'stop') assert.equal(world.saved().ticket(11).stoppedBy, 'a test');
    }
  }
});

test('a ticket that a person sent back after its merge starts a new round, one time', async (t) => {
  for (const withState of [true, false]) {
    const world = createWorld(t);
    await buildAll(world);
    world.github.change(11, { labels: ['ready-for-agent'], status: 'Todo' });
    if (!withState) world.loseState();
    await world.start();
    await world.start();
    assert.equal(world.saved().state.round, 2);
    assert.equal(world.show(11), 'ready-for-agent, Todo');
    assert.equal(world.show(12), 'none, In review');
    await buildAll(world);
    assert.equal(world.github.files.get(world.github.tip(SPEC_BRANCH))!['11.txt'], 'round 2');
  }
});

test('an answer or a send-back counts, also when the state file misses the end of the last step', async (t) => {
  for (const startBetween of [true, false]) {
    const world = createWorld(t);
    const { state } = await world.start();
    const open = await openTicket(world, state, world.github.issue(11));
    state.change({ failures: { 'a test': 3 } });
    const stop = () => stopTicket(world.github, state, 11, 'a test');
    assert.equal(await killAt(world, (call) => call === 'label 11 +blocked-for-agent', stop), true);
    if (startBetween) await world.start();
    world.github.change(11, { labels: ['ready-for-agent'] });
    await world.start();
    assert.equal(world.show(11), 'ready-for-agent, Todo');
    assert.deepEqual(world.saved().state.failures, {});
    // The commit from before the answer is not merged.
    assert.equal(world.github.pullRequests.find(({ number }) => number === open.number)!.state, 'closed');
  }

  const world = createWorld(t);
  const { state } = await world.start();
  const open = await openTicket(world, state, world.github.issue(11));
  const finish = () => finishTicket(world.github, state, world.github.issue(11), open);
  assert.equal(await killAt(world, (call) => call === 'label 11 -ready-for-agent', finish), true);
  world.github.change(11, { labels: ['ready-for-agent'], status: 'Todo' });
  await world.start();
  assert.equal(world.show(11), 'ready-for-agent, Todo');
  assert.equal(world.saved().state.round, 2);
});

test('the work of an earlier round goes away too', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  const open = await openTicket(world, state, world.github.issue(11));
  await stopTicket(world.github, state, 11, null);
  state.change({ round: 2 });
  world.github.change(11, { labels: ['ready-for-agent'] });
  await world.start();
  assert.equal(world.github.branches.has(open.head), false);
  assert.deepEqual(world.git.branches, []);
  assert.equal(world.github.pullRequests.at(-1)!.state, 'closed');
});

test('the answer to a finding of class 1 resets only its counter', async (t) => {
  const world = createWorld(t);
  const { state } = await world.start();
  state.change({ failures: { 'a test': 3, 'another test': 2 } });
  await startTicket(world.github, state, 11);
  state.changeTicket(11, { tries: 3 });
  await stopTicket(world.github, state, 11, 'a test');
  await world.start();
  assert.deepEqual(world.saved().state.failures, { 'a test': 3, 'another test': 2 });

  world.github.change(11, { labels: ['ready-for-agent'] });
  await world.start();
  assert.deepEqual(world.saved().state.failures, { 'another test': 2 });
  assert.equal(world.saved().ticket(11).tries, 0);
});

test('a kill after each change of a build gives the same end after a new start', async (t) => {
  let kills = 0;
  for (let at = 1; ; at += 1) {
    const world = createWorld(t);
    let calls = 0;
    if (!(await killAt(world, () => (calls += 1) === at, () => buildAll(world)))) break;
    kills += 1;
    await buildAll(world);
    const place = `kill after change ${at}`;
    assert.equal(world.show(11), 'none, In review', place);
    assert.equal(world.show(12), 'none, In review', place);
    assert.deepEqual([mergesOf(world, 11), mergesOf(world, 12)], [1, 1], place);
    assert.deepEqual([...world.github.branches.keys()], ['main', SPEC_BRANCH], place);
    assert.equal(world.github.pullRequests.some(({ state }) => state === 'open'), false, place);
    assert.deepEqual(Object.keys(world.github.files.get(world.github.tip(SPEC_BRANCH))!).sort(), ['11.txt', '12.txt', FRAGMENT]);
    assert.equal(world.saved().state.round, 1, place);
    assert.equal(existsSync(join(world.folder, 'state-10-new.json')), false);
  }
  assert.ok(kills >= 15, `${kills} kills`);
});

test('the text of the spec decides the level, also after a change of the title', async (t) => {
  const world = createWorld(t);
  await world.start();
  world.github.change(SPEC, { title: 'Spec: Another title', body: specBody('major') });
  assert.equal((await world.start()).specBranch, SPEC_BRANCH);
  // The fragment of the spec branch stays. The review of the spec PR checks its level.
  assert.equal(world.github.files.get(world.github.tip(SPEC_BRANCH))![FRAGMENT], 'Impact: minor\n');
});
