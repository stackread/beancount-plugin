import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { GitCli, GitError } from '../src/git.mts';
import { git, temporaryFolder, temporaryRepository } from './temporary-repository.mts';

test('the adapter reads the branch and the changed files', async (t) => {
  const root = temporaryRepository(t);
  const adapter = new GitCli(root);
  assert.equal(await adapter.currentBranch(), 'main');
  assert.deepEqual(await adapter.changedFiles(), []);

  writeFileSync(join(root, 'README.md'), 'changed\n');
  writeFileSync(join(root, 'new; touch x.txt'), '');
  git(root, 'checkout', '-q', '--detach');
  assert.equal(await adapter.currentBranch(), null);
  assert.deepEqual(await adapter.changedFiles(), [' M README.md', '?? "new; touch x.txt"']);
});

test('a folder without a repository gives an error with the message of git', async (t) => {
  await assert.rejects(new GitCli(temporaryFolder(t)).currentBranch(), (error: Error) => {
    assert.ok(error instanceof GitError);
    return /git (config|branch) failed: .*not a git repository/.test(error.message);
  });
});

test('the adapter starts no program that the local config or a hook names', async (t) => {
  const root = temporaryRepository(t);
  const trace = join(root, '.git', 'trace');
  for (const [key, value] of [
    ['core.fsmonitor', `touch ${trace}`],
    ['filter.x.clean', `touch ${trace}`],
    ['include.path', '/dev/null'],
    ['credential.helper', `!touch ${trace}`],
    ['remote.origin.uploadpack', `touch ${trace}`],
  ] as const) {
    git(root, 'config', key, value);
    await assert.rejects(new GitCli(root).changedFiles(), (error: Error) => error.message.includes(`"${key}"`));
    // The assertion comes first: git of the test itself would start the program.
    assert.equal(existsSync(trace), false, key);
    git(root, 'config', '--unset-all', key);
  }
  assert.deepEqual(await new GitCli(root).changedFiles(), []);
});

test('the adapter passes an argument list with the safe options', async () => {
  const calls: string[][] = [];
  const adapter = new GitCli('/root folder', async (program, args) => {
    calls.push([program, ...args]);
    return { code: 0, stdout: '', stderr: '' };
  });
  await adapter.changedFiles();
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.deepEqual(call.slice(0, 3), ['git', '-C', '/root folder']);
    assert.ok(call.includes('core.hooksPath=/dev/null') && call.includes('core.fsmonitor=false'));
  }
});
