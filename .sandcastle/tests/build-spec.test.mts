import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSpec } from '../src/build-spec.mts';
import { FakeGit } from './fakes/fake-git.mts';
import { FakeGitHub } from './fakes/fake-github.mts';

const SPEC_BODY = '# Spec\n\n## Tickets\n\n- Build: Sandcastle\n- [ ] #11\n';

/** A clean checkout of main and the spec #10 with three tickets. */
function world() {
  const git = new FakeGit();
  const github = new FakeGitHub();
  github.add({ number: 10, title: 'A spec', body: SPEC_BODY, labels: ['spec'] });
  github.add({ number: 11, title: 'First', state: 'closed' }, 10);
  github.add({ number: 12, title: 'Second', labels: ['ticket', 'ready-for-agent'], body: '## Blocked by\n\n- #11: its code.\n- #7\n- #8\n' }, 10);
  github.add({ number: 13, title: 'Third', body: '## Blocked by\n\n- none\n' }, 10);
  github.add({ number: 7, state: 'open' });
  return { git, github };
}

async function run(args: string[], { git, github } = world()) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await buildSpec(args, {
    git,
    github,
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
      'Open tickets: 2 of 3',
      '- #12 Second',
      '    labels: ticket, ready-for-agent',
      '    blocked by: #11 (closed), #7 (open), #8 (not found)',
      '- #13 Third',
      '    labels: none',
      '    blocked by: none',
      'Dry run: nothing was written.',
    ].join('\n'),
  });
});

for (const [args, message] of [
  [['--dry-run'], /number of the spec is missing/],
  [['ten', '--dry-run'], /"ten" is not the number of a spec/],
  [['0', '--dry-run'], /"0" is not the number/],
  [['10', '11', '--dry-run'], /Too many arguments: 10 11/],
  [['10', '--force', '--dry-run'], /Too many arguments: 10 --force/],
  [['10'], /build does not exist yet. Add --dry-run/],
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
