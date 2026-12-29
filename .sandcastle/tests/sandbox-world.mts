// A spec on real git repositories with a fake GitHub, for the tests of the build of a ticket. The
// sandbox is the real package with noSandbox() and the fake programs of tests/fakes/.

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { TestContext } from 'node:test';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { buildTicket } from '../src/build-ticket.mts';
import { GitCli } from '../src/git.mts';
import type { SandboxProvider } from '../src/sandbox.mts';
import { StateFile } from '../src/state-file.mts';
import { DEVELOPER, SPEC, SPEC_BRANCH, specBody } from './build-world.mts';
import { FakeGitHub } from './fakes/fake-github.mts';
import type { ReviewFinding } from '../src/review.mts';
import { git, temporaryFolder, temporaryRepository } from './temporary-repository.mts';

const FAKES = join(import.meta.dirname, 'fakes');

export const REPORT = {
  state: 'complete',
  question: null,
  assumptions: [],
  openProblems: [],
  findings: [],
  securityFinding: null,
  checkedPath: 'Ran the command. It printed 1.',
  changedDocs: [],
  testFiles: [],
} as const;

/** A script that writes files and commits them. */
export const commit = (files: Record<string, string>): string =>
  [
    ...Object.entries(files).map(([path, text]) => `mkdir -p "$(dirname '${path}')" && printf '%s\\n' '${text}' > '${path}'`),
    'git add -A',
    "git -c maintenance.auto=false -c gc.auto=0 commit -q -m 'Build the ticket'",
  ].join(' && ');

export interface Run {
  readonly sh?: string;
  /** Fields of the report, a raw text, or null for no report. */
  readonly report?: Record<string, unknown> | string | null;
  readonly end?: string;
  readonly exit?: number;
}

export const FINDING: ReviewFinding = {
  severity: 'must',
  axis: 'spec',
  file: 'a.txt',
  line: 1,
  rule: 'criterion 1',
  problem: 'The text is wrong.',
  repair: 'Write b.',
};

/** The last message of the fake reviewer. */
export const answerOf = (findings: readonly ReviewFinding[], securityFinding: string | null = null) =>
  `Done.\n<review-CODE>\n${JSON.stringify({ findings, securityFinding })}\n</review-CODE>`;

/** The real git, and the fake GitHub sees each push. */
class PushingGit extends GitCli {
  readonly #origin: string;
  readonly #github: FakeGitHub;

  constructor(root: string, origin: string, github: FakeGitHub) {
    super(root, origin);
    this.#origin = origin;
    this.#github = github;
  }

  override async push(sha: string, branch: string): Promise<void> {
    // The fake GitHub deleted the branch only in its memory.
    if (!this.#github.branches.has(branch)) git(this.#origin, 'update-ref', '-d', `refs/heads/${branch}`);
    await super.push(sha, branch);
    this.#github.receive(branch, sha);
  }
}

export function createSandboxWorld(test: TestContext, body = '## Blocked by\n\n- none\n') {
  const origin = temporaryRepository(test);
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(origin, path)), { recursive: true });
    writeFileSync(join(origin, path), text);
  };
  write('.gitignore', 'node_modules/\n');
  write('AGENTS.md', 'Rules\n');
  write('ui/src/a.ts', 'export {};\n');
  write('ui/src/a.test.ts', 'test\n');
  write('tests/test_a.py', 'test\n');
  mkdirSync(join(origin, '.sandcastle'));
  copyFileSync(resolve(import.meta.dirname, '../.gitignore'), join(origin, '.sandcastle/.gitignore'));
  git(origin, 'add', '.');
  git(origin, 'commit', '-q', '-m', 'Files');

  const root = join(temporaryFolder(test), 'checkout');
  git(origin, 'clone', '-q', origin, root);
  for (const [key, value] of [['user.name', 'Test'], ['user.email', 'test@example.com'], ['commit.gpgsign', 'false']]) {
    git(root, 'config', key!, value!);
  }
  const folder = join(root, '.sandcastle');
  writeFileSync(join(folder, '.env'), 'CLAUDE_CODE_OAUTH_TOKEN=token-of-a-test\n');

  const github = new FakeGitHub();
  const main = git(origin, 'rev-parse', 'main');
  github.branches.set('main', [{ sha: main, verified: true }]);
  github.files.set(main, {});
  github.add({ number: SPEC, title: 'Spec: A new page', body: specBody('none'), labels: ['spec'] });
  github.add({ number: 11, title: 'First', body, labels: ['ticket', 'ready-for-agent'], status: 'Todo' }, SPEC);

  /** Commits a file on the spec branch of the origin, as a squash merge of GitHub does. */
  const merge = (path: string): string => {
    git(origin, 'checkout', '-q', '-B', SPEC_BRANCH);
    write(path, 'merged\n');
    git(origin, 'add', '.');
    git(origin, 'commit', '-q', '-m', path);
    const sha = git(origin, 'rev-parse', 'HEAD');
    github.branches.set(SPEC_BRANCH, [...(github.branches.get(SPEC_BRANCH) ?? github.branches.get('main')!), { sha, verified: true }]);
    return sha;
  };
  git(origin, 'branch', SPEC_BRANCH);
  github.branches.set(SPEC_BRANCH, [{ sha: main, verified: true }]);

  const local = temporaryFolder(test);
  const environments: Record<string, string>[] = [];
  // The type of the package hides the function "create".
  const base = noSandbox({
    env: { PATH: `${FAKES}:${process.env['PATH']}`, FAKE_RUNS: local, FAKE_LOG: join(local, 'log') },
  }) as SandboxProvider & { create: (options: { env: Record<string, string> }) => Promise<unknown> };
  const provider: typeof base = {
    ...base,
    create: (options) => {
      environments.push(options.env);
      // Sandcastle writes into the git config of the home folder.
      return base.create({ ...options, env: { ...options.env, HOME: local } });
    },
  };
  /** Sets what the fake builder does in its runs. */
  const plan = (...runs: Run[]) => {
    runs.forEach(({ report = {}, ...run }, index) => {
      const text = report === null ? null : typeof report === 'string' ? report : JSON.stringify({ ...REPORT, ...report });
      const file = text === null ? {} : { report: { path: '.sandcastle/report-11.json', text } };
      writeFileSync(join(local, `${index + 1}.json`), JSON.stringify({ ...run, ...file }));
    });
  };
  /** Sets what the fake reviewer does. A run without a plan has no finding. */
  const planReview = (...runs: Pick<Run, 'sh' | 'end' | 'exit'>[]) => {
    runs.forEach((run, index) => writeFileSync(join(local, `review-${index + 1}.json`), JSON.stringify(run)));
  };
  const lines: string[] = [];
  const dependencies = {
    git: new PushingGit(root, origin, github),
    github,
    root,
    folder,
    developer: DEVELOPER,
    provider,
    print: (line: string) => void lines.push(line),
  };
  const state = StateFile.create(folder, SPEC, 1);
  return {
    ...dependencies,
    origin,
    state,
    local,
    lines,
    environments,
    merge,
    plan,
    planReview,
    build: () => buildTicket(github.issue(SPEC), github.issue(11), state, dependencies),
    /** What the fake builder got in a run, or the fake reviewer for "review-1". */
    call: (number: number | string): { args: string[]; prompt: string; home: string } =>
      JSON.parse(readFileSync(join(local, `${number}-call.json`), 'utf8')),
    wasCalled: (number: number | string) => existsSync(join(local, `${number}-call.json`)),
    /** The state file as the next start reads it. */
    saved: () => StateFile.open(folder, SPEC)!,
    log: () => readFileSync(join(local, 'log'), 'utf8').trim().split('\n'),
    answer: () => readFileSync(join(folder, 'review-11.json'), 'utf8'),
    report: () => join(folder, 'report-11.json'),
  };
}
