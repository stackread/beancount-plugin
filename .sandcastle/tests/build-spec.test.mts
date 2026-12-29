import assert from 'node:assert/strict';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildSpec } from '../src/build-spec.mts';
import { GitError } from '../src/git.mts';
import { runProgram } from '../src/program.mts';
import { Refusal } from '../src/refusal.mts';
import { createWorld } from './build-world.mts';
import { FakeGit } from './fakes/fake-git.mts';
import { FakeGitHub } from './fakes/fake-github.mts';
import { commit, createSandboxWorld } from './sandbox-world.mts';

const SPEC_BODY = '# Spec\n\n## Tickets\n\n- Build: Sandcastle\n- [ ] #11\n';

/** A clean checkout of main and the spec #10 with three tickets. */
function world() {
  const git = new FakeGit();
  const github = new FakeGitHub();
  github.add({ number: 10, title: 'A spec', body: SPEC_BODY, labels: ['spec'] });
  github.add({ number: 11, title: 'First', state: 'closed' }, 10);
  github.add({ number: 12, title: 'Second', labels: ['ticket', 'ready-for-agent'], body: '## Blocked by\n\n- #11: its code.\n- #7\n' }, 10);
  github.blockers.set(12, [11, 7]);
  github.add({ number: 13, title: 'Third', body: '## Blocked by\n\n- none\n' }, 10);
  github.add({ number: 7, state: 'open' });
  return { git, github };
}

interface World {
  git: FakeGit;
  github: FakeGitHub;
  folder?: string;
}

async function run(args: string[], { git, github, folder = '/no-folder' }: World = world()) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await buildSpec(args, {
    git,
    github,
    folder,
    root: '/no-folder',
    developer: 'dev',
    run: runProgram,
    createProvider: () => {
      throw new Refusal('This computer has no Seatbelt.');
    },
    print: (line) => out.push(line),
    printError: (line) => err.push(line),
  });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('the dry run prints the spec, its open tickets and their blockers', async () => {
  assert.deepEqual(await run(['10', '--dry-run']), {
    code: 0,
    err: '',
    out: [
      'Spec #10: A spec',
      'Open tickets: 2',
      '- #12 Second',
      '    status: Backlog, labels: ticket, ready-for-agent',
      '    blocked by: #11 (closed), #7 (Backlog)',
      '    build: no, it waits for #7',
      '- #13 Third',
      '    status: Backlog, labels: none',
      '    blocked by: none',
      '    build: no, it has no label "ready-for-agent"',
      'Next ticket: none',
      'Dry run: nothing was written.',
    ].join('\n'),
  });
});

test('the dry run writes nothing and reads the order of class 3 from the state file', async (t) => {
  const w = createWorld(t);
  const dry = await run(['10', '--dry-run'], w);
  assert.equal(dry.code, 0);
  assert.match(dry.out, /\nNext ticket: #11\nDry run: nothing was written\.$/);
  assert.deepEqual(w.github.writes, []);
  assert.deepEqual(readdirSync(w.folder), []);
  await w.start();
  w.saved().change({ owners: { 11: 12 } });
  assert.match((await run(['10', '--dry-run'], w)).out, /Next ticket: #12/);
});

/** The whole command on real repositories. */
async function runReal(w: ReturnType<typeof createSandboxWorld>) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await buildSpec(['10'], {
    ...w,
    run: runProgram,
    createProvider: () => w.provider,
    print: (line) => out.push(line),
    printError: (line) => err.push(line),
  });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

test('the command brings the next ticket into the spec branch, tells the gates and stops', async (t) => {
  const w = createSandboxWorld(t);
  w.plan({ sh: commit({ 'a.txt': 'a' }) });
  const { code, out, err } = await runReal(w);
  assert.equal(code, 1);
  assert.match(out, /^Spec branch: spec\/10-a-new-page\. Round: 1\.\n[^]*Next ticket: #11\n[^]*gate 4 passed, the review\.$/);
  assert.match(err, /^Ticket #11 is in the spec branch: pull request #101\. The build of the next ticket does not exist yet/);
  assert.equal(w.github.issue(11).status, 'In review');
  assert.match(w.log()[0]!, /^security find-generic-password/);
  assert.equal(existsSync(join(w.folder, 'lock-10.json')), false);
});

test('the command stops before the first agent when the sandbox can find the login of gh', async (t) => {
  const w = createSandboxWorld(t);
  const env = { ...w.provider.env };
  for (const [code, message] of [['0', /can find the login of gh/], ['1', /ended with the exit code 1, not with 44/]] as const) {
    Object.assign(w.provider.env, env, { FAKE_SECURITY: code });
    const { code: exit, err } = await runReal(w);
    assert.equal(exit, 1);
    assert.match(err, message);
  }
  assert.equal(w.wasCalled(1), false);
  assert.deepEqual(w.github.writes, []);
});

test('the command prints why a ticket stopped, and an error of the builder', async (t) => {
  const stopped = createSandboxWorld(t);
  stopped.plan({ report: { state: 'blocked', question: 'Which \u001b[31mcolor?\u0007' } });
  assert.match((await runReal(stopped)).err, /^Ticket #11 stopped\. The builder has a question: Which color\?$/);
  const failed = createSandboxWorld(t);
  failed.plan({ report: null, exit: 1 });
  const { code, err } = await runReal(failed);
  assert.equal(code, 1);
  assert.match(err, /^Sandcastle: /);
});

test('a message of git reaches the terminal without its control characters', async () => {
  const w = world();
  w.git.currentBranch = async () => {
    throw new GitError('git \u001b[31mfailed\u0007');
  };
  assert.deepEqual(await run(['10', '--dry-run'], w), { code: 1, out: '', err: 'git failed' });
});

test('without the token or without Seatbelt, the command writes nothing to GitHub', async (t) => {
  const w = createWorld(t);
  assert.match((await run(['10'], w)).err, /\.env is missing/);
  writeFileSync(join(w.folder, '.env'), 'CLAUDE_CODE_OAUTH_TOKEN=x\n');
  assert.match((await run(['10'], w)).err, /no Seatbelt/);
  assert.deepEqual(w.github.writes, []);
});

test('different blockers stop the command before it writes to GitHub', async (t) => {
  const w = createWorld(t);
  w.github.blockers.set(12, []);
  const { code, err } = await run(['10'], w);
  assert.equal(code, 1);
  assert.match(err, /The blockers of ticket #12 differ/);
  assert.deepEqual(w.github.writes, []);
});

test('a start deletes only the old result file of its spec, also when it is refused', async (t) => {
  const w = createWorld(t);
  for (const name of ['result-10.json', 'result-11.json']) writeFileSync(join(w.folder, name), 'old');
  w.git.branch = 'other';
  await run(['10', '--dry-run'], w);
  assert.deepEqual(readdirSync(w.folder), ['result-10.json', 'result-11.json']);
  await run(['10'], w);
  assert.deepEqual(readdirSync(w.folder), ['result-11.json']);
});

for (const [args, message] of [
  [['--dry-run'], /number of the spec is missing/],
  [['ten', '--dry-run'], /"ten" is not the number of a spec/],
  [['0', '--dry-run'], /"0" is not the number/],
  [['10', '11', '--dry-run'], /Too many arguments: 10 11/],
  [['10', '--force', '--dry-run'], /Too many arguments: 10 --force/],
] as const) {
  test(`wrong arguments give a message and the usage: ${args.join(' ')}`, async () => {
    const { code, out, err } = await run([...args]);
    assert.equal(code, 2);
    assert.equal(out, '');
    assert.match(err, message);
    assert.match(err, /Usage: npm --prefix \.sandcastle run build-spec/);
  });
}

test('a number that is no open spec gives a message', async () => {
  const w = world();
  w.github.add({ number: 20, isPullRequest: true });
  w.github.add({ number: 21, labels: ['spec'], state: 'closed', body: SPEC_BODY });
  for (const [number, message] of [
    ['99', /There is no issue #99/],
    ['20', /#20 is a pull request/],
    ['12', /#12 is not a spec: it has no label "spec"/],
    ['21', /Spec #21 is closed/],
  ] as const) {
    const { code, out, err } = await run([number, '--dry-run'], w);
    assert.equal(code, 1);
    assert.equal(out, '');
    assert.match(err, message);
  }
});

test('a spec without the line "Build: Sandcastle" is refused', async () => {
  const w = world();
  w.github.add({ number: 10, labels: ['spec'], body: '## Tickets\n\n- #11\n' });
  const { code, out, err } = await run(['10', '--dry-run'], w);
  assert.equal(code, 1);
  assert.equal(out, '');
  assert.match(err, /Spec #10 has no line "Build: Sandcastle"/);
});

test('a checkout that is not main is refused', async () => {
  const w = world();
  w.git.branch = 'ticket/1-x';
  assert.match((await run(['10', '--dry-run'], w)).err, /The checkout is on "ticket\/1-x".*only from main/);
  w.git.branch = null;
  const { code, err } = await run(['10', '--dry-run'], w);
  assert.equal(code, 1);
  assert.match(err, /No branch is checked out/);
});

test('a checkout that is not clean is refused, with the files', async () => {
  const w = world();
  w.git.files = [' M README.md', '?? new.txt'];
  const { code, out, err } = await run(['10', '--dry-run'], w);
  assert.equal(code, 1);
  assert.equal(out, '');
  assert.match(err, /not clean[^]* M README\.md\n\?\? new\.txt/);
});
