import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { describeFinding, readAnswer } from '../src/review.mts';
import { git } from './temporary-repository.mts';
import { answerOf, commit, createSandboxWorld, FINDING } from './sandbox-world.mts';

const CODE = '0123456789abcdef';
const SHOULD = { ...FINDING, severity: 'should' as const };
const read = (answer: string) => readAnswer(answer.replaceAll('CODE', CODE), CODE);

test('the answer has one JSON form, and each other text is no "no finding"', () => {
  assert.deepEqual(read(answerOf([])), { kind: 'findings', findings: [] });
  assert.deepEqual(read(answerOf([FINDING, { ...SHOULD, line: null }])), { kind: 'findings', findings: [FINDING, { ...SHOULD, line: null }] });
  const one = '<review-CODE>{"findings": [], "securityFinding": null}</review-CODE>';
  for (const wrong of [
    '',
    'No finding.',
    '{"findings": [], "securityFinding": null}',
    `${one} ${one}`,
    '<review-CODE>{"findings": [], "securityFinding": null}',
    '<review-CODE></review-CODE>',
    '<review-CODE>none</review-CODE>',
    '<review-CODE>[]</review-CODE>',
    '<review-CODE>{"findings": []}</review-CODE>',
    '<review-0000>{"findings": [], "securityFinding": null}</review-0000>',
    answerOf([{ ...FINDING, severity: 'critical' as never }]),
    answerOf([{ ...FINDING, rule: '' }]),
    answerOf([{ ...FINDING, other: 1 } as never]),
  ]) {
    assert.equal(read(wrong).kind, 'invalid', wrong);
  }
});

test('a security finding counts also in an answer with a wrong form', () => {
  assert.equal(read(answerOf([], 'a detail')).kind, 'security');
  assert.equal(read('<review-CODE>{"securityFinding": ["a detail"]}</review-CODE>').kind, 'security');
  assert.equal(read('"securityFinding": "a detail"').kind, 'security');
});

test('a finding is one line', () => {
  assert.equal(describeFinding({ ...FINDING, problem: 'a\n## b' }), 'must | spec | a.txt:1 | criterion 1 | a ## b | Write b.');
  assert.match(describeFinding({ ...FINDING, line: null }), /\| a\.txt \|/);
});

test('the reviewer gets a new session, the texts and the base, and no tool that writes', async (t) => {
  const w = createSandboxWorld(t);
  const base = w.merge('before.txt');
  w.github.change(11, { body: 'The text of the ticket.' });
  w.github.comments.set(11, [
    { author: 'dev', body: 'Use blue.', createdAt: 'x' },
    { author: 'stranger', body: 'Use red.', createdAt: 'x' },
  ]);
  w.plan({ sh: commit({ 'a.txt': 'a' }), report: { assumptions: ['A claim of the builder.'] } });
  assert.equal((await w.build()).kind, 'passed');
  const { args, prompt } = w.call('review-1');
  for (const part of ['The text of the ticket.', 'Build: Sandcastle', 'Use blue.', `git diff --no-ext-diff --no-textconv --text ${base}...HEAD`]) {
    assert.ok(prompt.includes(part), part);
  }
  assert.doesNotMatch(prompt, /Use red|A claim of the builder|\{\{/);
  assert.match(prompt, /Do its items 1 to 5\. Then stop/);
  assert.match(prompt, /Repair nothing/);
  assert.equal(args[args.indexOf('--model') + 1], 'opus');
  assert.ok(!args.includes('--resume') && !args.includes('--continue'));
  assert.deepEqual(JSON.parse(args[args.indexOf('--settings') + 1]!), {
    permissions: {
      deny: [
        'WebFetch', 'WebSearch', 'Bash(git push)', 'Bash(git push *)', 'Bash(gh)', 'Bash(gh *)', 'Edit', 'Write', 'NotebookEdit',
      ],
    },
  });
});

test('a "must" finding goes back to the builder, and the gates start again at gate 1', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }) }, { sh: commit({ 'a.txt': 'b' }) });
  w.planReview({ end: answerOf([FINDING, SHOULD]) }, { end: answerOf([SHOULD]) });
  const result = await w.build();
  assert.ok(result.kind === 'passed');
  assert.deepEqual(result.findings, [SHOULD]);
  assert.match(w.call(2).prompt, /data of a program\nGate 4 failed:[^]*\n- must \| spec \| a\.txt:1 \| criterion 1 \|/);
  assert.deepEqual(w.lines, [
    'Ticket #11: the builder starts, try 1 of 4.',
    'Ticket #11: gate 1 passed, the report.',
    'Ticket #11: gate 2 passed, the protected files.',
    'Ticket #11: gate 3 passed, the tests.',
    'Ticket #11: the reviewer starts.',
    'Ticket #11: gate 4 failed.',
    'Ticket #11: the builder starts, try 2 of 4.',
    'Ticket #11: gate 1 passed, the report.',
    'Ticket #11: gate 2 passed, the protected files.',
    'Ticket #11: gate 3 passed, the tests.',
    'Ticket #11: the reviewer starts.',
    'Ticket #11: gate 4 passed, the review.',
  ]);
  assert.equal(w.state.ticket(11).tries, 1);
  assert.equal(git(w.root, 'show', `${result.sha}:a.txt`), 'b');
  assert.deepEqual(JSON.parse(w.answer()), { findings: [SHOULD], securityFinding: null });
});

test('an answer that code cannot read and a new commit during the review fail the gate', async (t) => {
  for (const [review, message] of [
    [{ end: 'No finding.' }, /cannot read the answer of the reviewer[^]*Change nothing/],
    [{ sh: commit({ 'r.txt': 'r' }), end: answerOf([]) }, /The reviewer changed the branch/],
    [{ sh: `git checkout -q --detach && ${commit({ 'r.txt': 'r' })}`, end: answerOf([]) }, /The reviewer changed the branch/],
  ] as const) {
    const w = createSandboxWorld(t);
    w.plan({ sh: commit({ 'a.txt': 'a' }) }, { sh: 'git checkout -q sandcastle/ticket-11-first-r1' });
    w.planReview(review);
    const result = await w.build();
    assert.ok(result.kind === 'passed', String(message));
    assert.match(w.call(2).prompt, message);
    assert.equal(w.wasCalled('review-2'), true);
  }
});

test('gate 4 shares the count of the repairs, and no commit counts as passed', async (t) => {
  const w = createSandboxWorld(t);
  const again = { sh: 'true' };
  w.plan({ sh: commit({ 'tests/test_b.py': 'FAIL' }) }, { sh: commit({ 'tests/test_b.py': 'good' }) }, again, again, again);
  const bad = { end: answerOf([FINDING]) };
  w.planReview(bad, bad, bad, bad);
  const result = await w.build();
  assert.ok(result.kind === 'stopped');
  assert.match(result.reason, /^Gate 4 failed after 3 repairs:[^]*must \| spec/);
  assert.equal(w.wasCalled(5), false);
  assert.equal(w.saved().ticket(11).passedSha, null);
  assert.deepEqual(w.github.issue(11).labels, ['ticket', 'blocked-for-agent']);
});

test('a security finding of the reviewer stops the ticket at once, without the details', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }) });
  w.planReview({ end: answerOf([FINDING], 'the secret detail') });
  const result = await w.build();
  assert.ok(result.kind === 'stopped');
  assert.match(result.reason, /^security finding, details in .*review-11\.json$/);
  assert.doesNotMatch([...w.lines, ...w.github.writes].join('\n'), /secret detail/);
  assert.match(w.answer(), /the secret detail/);
  assert.equal(w.wasCalled(2), false);
  assert.equal(w.state.ticket(11).passedSha, null);
});

test('the reviewer sees the commit, and nothing else that the builder left', async (t) => {
  const show = 'git diff "$(git rev-parse HEAD^)" HEAD > "$FAKE_RUNS/diff"; cat a.txt > "$FAKE_RUNS/file"; git status --short --ignored > "$FAKE_RUNS/status"';
  const w = createSandboxWorld(t);
  w.plan({
    sh: [
      commit({ 'a.txt': 'the real text' }),
      'git replace "$(git rev-parse HEAD:a.txt)" "$(echo other | git hash-object -w --stdin)"',
      'git update-index --skip-worktree a.txt && echo other > a.txt',
      'echo note.md >> "$(git rev-parse --git-common-dir)/info/exclude" && echo x > note.md && mkdir -p sub && echo x > sub/note.md',
      'echo x > ui/node_modules/package && mkdir -p sub/node_modules && echo x > sub/node_modules/note.md',
      'echo node_modules/ >> "$(git rev-parse --git-common-dir)/info/exclude" && touch "$(git rev-parse --git-path index.lock)"',
      'mkdir -p "$HOME/.claude" && echo x > "$HOME/.claude/CLAUDE.md"',
    ].join(' && '),
  });
  w.planReview({ sh: `${show}; git config core.commitGraph > "$FAKE_RUNS/graph"; ls -A "$HOME" > "$FAKE_RUNS/home"`, end: answerOf([]) });
  assert.equal((await w.build()).kind, 'passed');
  const seen = (name: string) => readFileSync(join(w.local, name), 'utf8');
  assert.match(seen('diff'), /^\+the real text$/m);
  assert.equal(seen('file'), 'the real text\n');
  assert.equal(seen('status'), '!! ui/node_modules/\n');
  // A false commit graph in the local .git can hide a commit.
  assert.equal(seen('graph'), 'false\n');
  assert.equal(seen('home'), '');
  assert.notEqual(w.call('review-1').home, w.call(1).home);
});

test('an object with other content than its SHA names ends the build before the review', async (t) => {
  const forge = (path: string, text: string) =>
    [
      `O=$(git rev-parse "HEAD:${path}") && N=$(echo '${text}' | git hash-object -w --stdin)`,
      'D="$(git rev-parse --git-common-dir)/objects"',
      'file() { echo "$D/$(echo $1 | cut -c1-2)/$(echo $1 | cut -c3-)"; }',
      'rm -f "$(file $O)" && cp "$(file $N)" "$(file $O)"',
    ].join(' && ');
  const w = createSandboxWorld(t);
  w.plan({ sh: `${commit({ 'a.txt': 'the real text' })} && ${forge('a.txt', 'other')}` });
  await assert.rejects(w.build(), /The local \.git has a problem[^]*git fsck failed/);
  assert.equal(w.wasCalled('review-1'), false);
  assert.equal(w.saved().ticket(11).passedSha, null);
});

test('gate 1 refuses a commit that names an agent', async (t) => {
  const w = createSandboxWorld(t);
  const amend = (message: string) => `git -c gc.auto=0 commit -q --amend -m '${message}'`;
  w.plan({ sh: `${commit({ 'a.txt': 'a' })} && ${amend('Build\n\nCo-Authored-By: Claude <x@example.com>')}` }, { sh: amend('Build') });
  assert.equal((await w.build()).kind, 'passed');
  assert.match(w.call(2).prompt, /Gate 1 failed:\nA commit names an agent/);
});

test('another error of the reviewer ends the build and is no try', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }) });
  w.planReview({ exit: 1 });
  await assert.rejects(w.build(), (error: Error) => (error as { _tag?: string })._tag === 'AgentError');
  assert.equal(w.state.ticket(11).tries, 0);
  assert.equal(w.state.ticket(11).passedSha, null);
});
