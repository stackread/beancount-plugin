import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { claudeCode, createSandbox } from '@ai-hero/sandcastle';
import { noSandbox } from '@ai-hero/sandcastle/sandboxes/no-sandbox';
import { readDeveloper, readRepository } from '../src/config.mts';
import { git, temporaryRepository } from './temporary-repository.mts';

const FOLDER = resolve(import.meta.dirname, '..');
const ROOT = resolve(FOLDER, '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');

test('each package has an exact version, and the root has no package.json', () => {
  const manifest = JSON.parse(read('.sandcastle/package.json'));
  const versions: Record<string, string> = { ...manifest.dependencies, ...manifest.devDependencies };
  assert.equal(versions['@ai-hero/sandcastle'], '0.21.0');
  for (const [name, version] of Object.entries(versions)) assert.match(version, /^\d+\.\d+\.\d+$/, name);
  assert.equal(existsSync(join(ROOT, 'package.json')), false);
});

test('git ignores each local file of a build, and the example names only the token', () => {
  const ignored = ['.env', 'logs/a', 'locks/a', 'worktrees/a', 'node_modules/a', 'state-1.json', 'state-1-new.json', 'report-1.json', 'review-1.json', 'result-1.json', 'lock-1.json', 'lock-1-old-5.json'];
  const output = execFileSync('git', ['check-ignore', '--no-index', ...ignored], { cwd: FOLDER, encoding: 'utf8' });
  assert.deepEqual(output.trim().split('\n'), ignored);
  assert.equal(read('.sandcastle/.env.example'), 'CLAUDE_CODE_OAUTH_TOKEN=\n');
});

test('the config gives the repository and the developer', () => {
  assert.equal(readRepository(ROOT), 'stackread/beancount-plugin');
  assert.equal(readDeveloper(ROOT), 'b0r1sp');
});

test('the step of tools/check.sh runs the type check and the tests, and the help lists it', () => {
  const script = read('tools/check.sh');
  assert.match(script, /npm run typecheck && npm test/);
  assert.match(script, /run "sandcastle" /);
  const help = spawnSync('bash', [join(ROOT, 'tools/check.sh'), '--help'], { encoding: 'utf8' });
  assert.match(help.stdout, /13\. Tests of \.sandcastle\b/);
});

// The later tickets build on this: the real package, without a sandbox and with a fake agent.
test('Sandcastle runs a fake agent on a work branch', { timeout: 60_000 }, async (t) => {
  const root = temporaryRepository(t);
  const branch = 'sandcastle/ticket-1-test-r1';
  const sandbox = await createSandbox({ branch, baseBranch: 'main', cwd: root, sandbox: noSandbox() });
  const path = `${join(FOLDER, 'tests/fakes')}:${process.env['PATH']}`;
  const result = await sandbox.run({
    agent: claudeCode('opus', { captureSessions: false, env: { PATH: path } }),
    prompt: 'Build the ticket.',
    logging: { type: 'file', path: join(root, '.git', 'run.log') },
  });
  assert.equal(result.completionSignal, '<promise>COMPLETE</promise>');
  assert.deepEqual(result.commits, [{ sha: git(root, 'rev-parse', branch) }]);
  assert.equal(git(root, 'log', '--format=%s', `main..${branch}`), 'Build the ticket');
  assert.equal((await sandbox.close()).preservedWorktreePath, undefined);
});
