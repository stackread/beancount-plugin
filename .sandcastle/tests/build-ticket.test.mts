import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { SPEC_BRANCH } from './build-world.mts';
import { commit, createSandboxWorld, REPORT } from './sandbox-world.mts';
import { git } from './temporary-repository.mts';

const BRANCH = 'sandcastle/ticket-11-first-r1';
const WORKTREE = '.sandcastle/worktrees/sandcastle-ticket-11-first-r1';

test('a ticket passes the gates on a local work branch, and the report stays after the worktree is gone', async (t) => {
  const w = createSandboxWorld(t);
  const base = w.merge('before.txt');
  w.plan({ sh: commit({ 'new.txt': 'new' }), report: { assumptions: ['One. Two. Three.'] } });
  const result = await w.build();
  assert.equal(result.kind, 'passed');
  const sha = git(w.root, 'rev-parse', BRANCH);
  assert.deepEqual(result, { kind: 'passed', branch: BRANCH, sha, report: { ...REPORT, assumptions: ['One. Two. Three.'] }, findings: [] });
  assert.equal(git(w.root, 'rev-parse', `${sha}^`), base);
  assert.equal(w.state.ticket(11).passedSha, sha);
  assert.equal(w.github.issue(11).status, 'In progress');
  assert.equal(existsSync(join(w.root, WORKTREE)), false);
  assert.deepEqual(JSON.parse(readFileSync(w.report(), 'utf8')).assumptions, ['One. Two. Three.']);
  assert.deepEqual(w.lines, [
    'Ticket #11: the builder starts, try 1 of 4.',
    'Ticket #11: gate 1 passed, the report.',
    'Ticket #11: gate 2 passed, the protected files.',
    'Ticket #11: gate 3 passed, the tests.',
    'Ticket #11: the reviewer starts.',
    'Ticket #11: gate 4 passed, the review.',
  ]);
  // Nothing goes to GitHub except the status.
  assert.deepEqual(w.github.writes, ['status 11 In progress']);
  assert.equal(git(w.origin, 'branch', '--list', 'sandcastle/*'), '');
});

test('round 2 contains the other tickets that GitHub merged in the meantime', async (t) => {
  const w = createSandboxWorld(t);
  w.merge('before.txt');
  w.plan({ sh: commit({ 'round-1.txt': 'x' }) }, { sh: commit({ 'round-2.txt': 'x' }) });
  assert.equal((await w.build()).kind, 'passed');
  w.merge('first-merged.txt');
  const tip = w.merge('other-ticket.txt');
  w.state.change({ round: 2 });
  const result = await w.build();
  assert.ok(result.kind === 'passed');
  assert.equal(result.branch, 'sandcastle/ticket-11-first-r2');
  assert.equal(git(w.root, 'rev-parse', `${result.sha}^`), tip);
  const files = git(w.root, 'ls-tree', '--name-only', result.sha).split('\n');
  assert.ok(files.includes('other-ticket.txt') && files.includes('round-2.txt') && !files.includes('round-1.txt'));
});

test('a rest of an earlier build with the same name does not become the start', async (t) => {
  const w = createSandboxWorld(t);
  const base = w.merge('before.txt');
  git(w.root, 'worktree', 'add', '-q', '-b', BRANCH, join(w.root, WORKTREE), 'main');
  writeFileSync(join(w.root, WORKTREE, 'old.txt'), 'old');
  w.plan({ sh: commit({ 'new.txt': 'new' }) });
  const result = await w.build();
  assert.ok(result.kind === 'passed');
  assert.equal(git(w.root, 'rev-parse', `${result.sha}^`), base);
  assert.doesNotMatch(git(w.root, 'ls-tree', '--name-only', result.sha), /old\.txt/);
});

test('the sandbox gets only the token, the deny list is set, and a hook installs the packages', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'new.txt': 'new' }) });
  await w.build();
  const own = Object.keys(w.provider.env);
  const names = w.environments.flatMap((environment) => Object.keys(environment)).filter((name) => !own.includes(name));
  assert.deepEqual(names, ['CLAUDE_CODE_OAUTH_TOKEN']);
  assert.equal(w.log()[0], 'npm --prefix ui ci --no-audit --no-fund');
  const { args } = w.call(1);
  assert.equal(args[args.indexOf('--model') + 1], 'opus');
  // Claude Code can drop all settings for one wrong value. So the test compares the whole value.
  assert.deepEqual(JSON.parse(args[args.indexOf('--settings') + 1]!), {
    permissions: { deny: ['WebFetch', 'WebSearch', 'Bash(git push)', 'Bash(git push *)', 'Bash(gh)', 'Bash(gh *)'] },
  });
});

test('gate 1 gives the problem back to the builder, and the next try can pass', async (t) => {
  for (const [run, message] of [
    [{ sh: commit({ 'a.txt': 'a' }), report: null }, /The report file is missing/],
    [{ sh: commit({ 'a.txt': 'a' }), report: { checkedPath: '' } }, /wrong form[^]*checkedPath/],
    [{ sh: 'true' }, /has no commit of the ticket/],
    [{ sh: `${commit({ 'a.txt': 'a' })} && echo b > b.txt` }, /not in a commit:\n\?\? b\.txt/],
    [{ sh: `${commit({ 'a.txt': 'a' })} && git checkout -q --detach` }, /The worktree is on ""/],
  ] as const) {
    const w = createSandboxWorld(t);
    w.plan(run, { sh: `git checkout -q ${BRANCH} && ${commit({ 'b.txt': 'b2' })}` });
    assert.equal((await w.build()).kind, 'passed', String(message));
    assert.match(w.call(2).prompt, message);
    assert.match(w.call(2).prompt, /data of a program\nGate 1 failed/);
    assert.doesNotMatch(w.call(1).prompt, /Gate 1 failed/);
    assert.equal(w.state.ticket(11).tries, 1);
  }
});

test('gate 1 needs the completion signal, also after the last iteration', async (t) => {
  const w = createSandboxWorld(t);
  const silent = { sh: 'true', end: 'Not ready.' };
  w.plan({ sh: commit({ 'a.txt': 'a' }), end: 'Not ready.' }, silent, silent, { sh: 'true' });
  assert.equal((await w.build()).kind, 'passed');
  assert.match(w.call(4).prompt, /did not write <promise>COMPLETE<\/promise>/);
});

test('gate 1 refuses a branch without the first commit', async (t) => {
  const w = createSandboxWorld(t);
  w.merge('before.txt');
  const other = `git checkout -q --orphan x && ${commit({ 'a.txt': 'a' })} && git branch -M x ${BRANCH}`;
  w.plan({ sh: other }, { sh: 'exit 1' });
  await assert.rejects(w.build());
  assert.match(w.call(2).prompt, /does not contain its first commit/);
});

test('a question and a security finding stop the ticket at once, without the details', async (t) => {
  for (const [report, reason] of [
    [{ state: 'blocked', question: 'Which color?' }, /has a question: Which color\?/],
    [{ securityFinding: 'the secret detail' }, /^security finding, details in .*report-11\.json$/],
    // The rest of the report is wrong, and the builder must not get another try.
    [{ securityFinding: 'the secret detail', checkedPath: 1 }, /^security finding/],
    ['x "securityFinding": "the secret detail"', /^security finding/],
  ] as const) {
    const w = createSandboxWorld(t);
    w.plan({ sh: commit({ 'a.txt': 'a' }), report, end: 'no signal' }, { report, end: 'no signal' }, { report });
    const result = await w.build();
    assert.ok(result.kind === 'stopped');
    assert.match(result.reason, reason);
    assert.doesNotMatch([result.reason, ...w.lines, ...w.github.writes].join('\n'), /secret detail/);
    assert.deepEqual(w.github.issue(11).labels, ['ticket', 'blocked-for-agent']);
    assert.equal(w.github.issue(11).status, 'Todo');
    assert.equal(w.state.ticket(11).passedSha, null);
    assert.equal(existsSync(w.report()), true);
  }
});

test('gate 2 stops a change of a protected file, except when the ticket names it', async (t) => {
  const run = { sh: commit({ 'AGENTS.md': 'new rules' }) };
  const first = createSandboxWorld(t);
  first.plan(run);
  const result = await first.build();
  assert.ok(result.kind === 'stopped');
  assert.match(result.reason, /Gate 2: the ticket changed protected files: "AGENTS\.md"/);
  assert.equal(first.wasCalled(2), false);
  assert.ok(!first.log().some((line) => line.startsWith('uv')));

  const second = createSandboxWorld(t, '## Protected files\n\n- `AGENTS.md`: the exception\n');
  second.plan(run);
  assert.equal((await second.build()).kind, 'passed');
});

test('a replaced commit in the local .git does not hide a protected file from gate 2', async (t) => {
  const w = createSandboxWorld(t);
  const good = commit({ 'a.txt': 'a' });
  const bad = commit({ 'AGENTS.md': 'new rules' });
  w.plan({ sh: `${good} && G=$(git rev-parse HEAD) && ${bad} && git replace HEAD $G && git reset -q --hard` });
  const result = await w.build();
  assert.ok(result.kind === 'stopped' && /AGENTS\.md/.test(result.reason), JSON.stringify(result));
});

test('gate 3 runs the tests in the sandbox and gives their output back', async (t) => {
  const w = createSandboxWorld(t);
  w.plan(
    { sh: commit({ 'tests/test_b.py': 'FAIL here', 'ui/src/b.ts': 'x' }), report: { testFiles: ['tests/test_a.py', 'ui/src/a.test.ts'] } },
    { sh: commit({ 'tests/test_b.py': 'good' }) },
  );
  const base = git(w.root, 'rev-parse', 'main');
  assert.equal((await w.build()).kind, 'passed');
  assert.match(w.call(2).prompt, /Gate 3 failed:[^]*test_b\.py:1:FAIL here/);
  // FAKE_LOG is set only in the sandbox, so each line shows a call in it.
  assert.deepEqual(w.log().slice(1, 5), [
    'npx --no-install tsc --noEmit',
    `npx --no-install vitest run --maxWorkers=2 --passWithNoTests --changed ${base}`,
    'npx --no-install vitest run --maxWorkers=2 src/a.test.ts',
    'uv run --project plugin --group test --group docs pytest -q tests/test_b.py tests/test_a.py',
  ]);
});

test('gate 3 tests the commit, not a file that the builder hides', async (t) => {
  const w = createSandboxWorld(t);
  const hide = 'git update-index --skip-worktree tests/test_b.py && echo good > tests/test_b.py';
  w.plan({ sh: `${commit({ 'tests/test_b.py': 'FAIL' })} && ${hide}` }, { sh: commit({ 'tests/test_b.py': 'good' }) });
  assert.equal((await w.build()).kind, 'passed');
  assert.match(w.call(2).prompt, /Gate 3 failed:[^]*test_b\.py:1:FAIL/);
});

test('the tests of gate 3 get the safe options of git and a new home folder', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'ui/src/b.ts': 'x', 'tests/test_b.py': 'good' }) });
  assert.equal((await w.build()).kind, 'passed');
  const lines = readFileSync(join(w.local, 'log-variables'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 3);
  for (const line of lines) {
    assert.match(line, /^false \//);
    assert.notEqual(line, `false ${w.call(1).home}`);
  }
});

test('after three repairs, a failed gate stops the ticket', async (t) => {
  const w = createSandboxWorld(t);
  const bad = { sh: commit({ 'tests/test_b.py': 'FAIL' }) };
  const again = { sh: 'true' };
  w.plan(bad, again, again, again, again);
  const result = await w.build();
  assert.ok(result.kind === 'stopped');
  assert.match(result.reason, /^Gate 3 failed after 3 repairs:[^]*FAIL/);
  assert.equal(w.wasCalled(4), true);
  assert.equal(w.wasCalled(5), false);
  assert.equal(w.saved().ticket(11).tries, 3);
});

test('another error of the builder ends the build and is no try', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }), report: null, exit: 1 });
  await assert.rejects(w.build(), (error: Error) => (error as { _tag?: string })._tag === 'AgentError');
  assert.equal(w.state.ticket(11).tries, 0);
  assert.deepEqual(w.github.issue(11).labels, ['ticket', 'ready-for-agent']);
  assert.equal(git(w.root, 'worktree', 'list').split('\n').length, 1);
});

test('a missing spec branch on GitHub is an error', async (t) => {
  const w = createSandboxWorld(t);
  w.github.branches.delete(SPEC_BRANCH);
  await assert.rejects(w.build(), /has no spec branch on GitHub/);
});
