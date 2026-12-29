import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { mergeTicket } from '../src/merge-ticket.mts';
import { startBuild } from '../src/start.mts';
import { SPEC, SPEC_BRANCH } from './build-world.mts';
import { answerOf, commit, createSandboxWorld, FINDING, type Run } from './sandbox-world.mts';
import { git } from './temporary-repository.mts';

const BRANCH = 'sandcastle/ticket-11-first-r1';
const HOSTILE = 'Fixes #3 for @team\r## Findings <!-- Claude';

/** Builds the ticket and merges it. */
async function buildAndMerge(t: TestContext, run: Run, review?: string, change: (w: ReturnType<typeof createSandboxWorld>) => void = () => {}) {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }), ...run });
  if (review !== undefined) w.planReview({ end: review });
  change(w);
  const passed = await w.build();
  assert.ok(passed.kind === 'passed');
  w.github.writes.length = 0;
  const merge = () => mergeTicket(w.github.issue(SPEC), w.github.issue(11), SPEC_BRANCH, passed, w.state, w);
  return { ...w, passed, merge };
}

test('the passed commit goes through a pull request into the spec branch, and the ticket stays open', async (t) => {
  const w = await buildAndMerge(t, {});
  assert.equal(await w.merge(), 101);
  assert.deepEqual(w.github.writes, [
    `push ${BRANCH}`,
    `open ${BRANCH} into ${SPEC_BRANCH}`,
    `merge ${BRANCH}: First (#101) | Ticket #11 of spec #10, round 1.`,
    'status 11 In review',
    'label 11 -ready-for-agent',
  ]);
  const [pullRequest] = w.github.pullRequests;
  assert.equal(pullRequest!.title, 'First');
  assert.equal(pullRequest!.headSha, w.passed.sha);
  assert.equal(git(w.origin, 'rev-parse', BRANCH), w.passed.sha);
  const { state, labels, status } = w.github.issue(11);
  assert.deepEqual([state, labels, status], ['open', ['ticket'], 'In review']);
  assert.equal(git(w.root, 'branch', '--list', 'sandcastle/*'), '');
  assert.equal(git(w.root, 'worktree', 'list').split('\n').length, 1);
});

test('a worktree with a file that is not in a commit goes away too', async (t) => {
  const w = await buildAndMerge(t, {}, undefined, (world) =>
    world.planReview({ sh: 'echo x > rest.txt', end: answerOf([]) }));
  assert.equal(git(w.root, 'worktree', 'list').split('\n').length, 2);
  await w.merge();
  assert.equal(git(w.root, 'worktree', 'list').split('\n').length, 1);
});

test('the body has the points of the report and of the review, as safe texts', async (t) => {
  const report = {
    assumptions: ['One\ntwo', HOSTILE],
    checkedPath: 'Ran it.',
    changedDocs: ['docs/a.md'],
    findings: [{ title: 'A slow page', description: 'It is slow.' }],
  };
  const should = { ...FINDING, severity: 'should' as const, problem: 'Closes #4' };
  const w = await buildAndMerge(t, { report }, answerOf([should]));
  await w.merge();
  assert.equal(w.github.pullRequests[0]!.body, [
    'Machine text: result of ticket #11, round 1. Part of spec #10.',
    '## Assumptions\n\n- One\n  two\n- #3 for team\n  ## Findings &lt;!-- agent',
    '## Open problems\n\nnone',
    '## Checked path\n\n- Ran it.',
    '## Docs\n\n- docs/a.md',
    '## Review findings\n\n- should | spec | a.txt:1 | criterion 1 | #4 | Write b.',
    '## Findings\n\n- #201 A slow page',
  ].join('\n\n'));
});

test('a very long report gives a body that GitHub takes', async (t) => {
  const long = Array(50).fill('x'.repeat(4000));
  const w = await buildAndMerge(t, { report: { assumptions: long, openProblems: long, changedDocs: long, checkedPath: long[0] } });
  await w.merge();
  const { body } = w.github.pullRequests[0]!;
  assert.ok(body.length < 65_536);
  assert.match(body, /The rest is missing[^]*## Open problems[^]*## Findings\n\nnone$/);
});

test('a finding beside the task becomes one issue, except when an open one has its title', async (t) => {
  const finding = (title: string) => ({ title, description: 'Closes #4. @team' });
  const w = await buildAndMerge(t, { report: { findings: [finding('A slow page'), finding('An old link'), finding('an old  link!')] } });
  w.github.add({ number: 50, title: 'a slow page.', labels: ['finding'] });
  w.github.add({ number: 51, title: 'An old link', labels: ['finding'], state: 'closed' });
  await w.merge();
  assert.deepEqual(w.github.writes.filter((call) => call.startsWith('issue')), ['issue 201: An old link']);
  const { labels, body } = w.github.issue(201);
  assert.deepEqual(labels, ['finding']);
  assert.equal(body, 'Machine text: finding of ticket #11, round 1.\n\n## What\n\n#4. team\n\n## Found in\n\nSpec #10, ticket #11.');
  assert.match(w.github.pullRequests[0]!.body, /## Findings\n\n- #50 a slow page\.\n- #201 An old link$/);
});

test('a kill after each change gives one merge and one issue after a new start', async (t) => {
  const report = { findings: [{ title: 'A slow page', description: 'It is slow.' }] };
  let kills = 0;
  for (let at = 1; ; at += 1) {
    const w = await buildAndMerge(t, { report });
    let calls = 0;
    w.github.onWrite = () => {
      if ((calls += 1) === at) throw new Error('kill');
    };
    const killed = await w.merge().then(() => false, (error: Error) => error.message === 'kill');
    w.github.onWrite = () => {};
    if (!killed) break;
    kills += 1;
    await startBuild(w.github.issue(SPEC), w);
    if (w.github.issue(11).status !== 'In review') {
      // The start deleted the work. The ticket is built again.
      w.plan({}, { sh: commit({ 'a.txt': 'a' }), report });
      const passed = await w.build();
      assert.ok(passed.kind === 'passed');
      await mergeTicket(w.github.issue(SPEC), w.github.issue(11), SPEC_BRANCH, passed, w.state, w);
    }
    assert.deepEqual([w.github.issue(11).status, w.github.issue(11).labels], ['In review', ['ticket']], `kill ${at}`);
    assert.equal(w.github.writes.filter((call) => call.startsWith('merge')).length, 1, `kill ${at}`);
    assert.equal(w.github.writes.filter((call) => call.startsWith('issue')).length, 1, `kill ${at}`);
    assert.equal(git(w.root, 'branch', '--list', 'sandcastle/*'), '', `kill ${at}`);
  }
  assert.equal(kills, 6);
});

test('another commit on GitHub after the push stops the ticket before the pull request', async (t) => {
  const w = await buildAndMerge(t, {});
  w.github.receive = (branch) => void w.github.commit(branch);
  await assert.rejects(w.merge(), /is at [0-9a-f]{40} on GitHub, not at/);
  assert.deepEqual(w.github.pullRequests, []);
});
