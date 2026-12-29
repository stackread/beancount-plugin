import assert from 'node:assert/strict';
import { existsSync, mkdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { GitCli, GitError } from '../src/git.mts';
import { runProgram } from '../src/program.mts';
import { git, temporaryFolder, temporaryRepository } from './temporary-repository.mts';

test('the adapter reads the branch and the changed files', async (t) => {
  const root = temporaryRepository(t);
  const adapter = new GitCli(root, 'none');
  assert.equal(await adapter.currentBranch(), 'main');
  assert.deepEqual(await adapter.changedFiles(), []);

  writeFileSync(join(root, 'README.md'), 'changed\n');
  writeFileSync(join(root, 'new; touch x.txt'), '');
  git(root, 'checkout', '-q', '--detach');
  assert.equal(await adapter.currentBranch(), null);
  assert.deepEqual(await adapter.changedFiles(), [' M README.md', '?? "new; touch x.txt"']);
});

test('a folder without a repository gives an error with the message of git', async (t) => {
  await assert.rejects(new GitCli(temporaryFolder(t), 'none').currentBranch(), (error: Error) => {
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
    ['extensions.worktreeconfig', 'true'],
    ['credential.helper', `!touch ${trace}`],
    ['remote.origin.uploadpack', `touch ${trace}`],
  ] as const) {
    git(root, 'config', key, value);
    await assert.rejects(new GitCli(root, 'none').changedFiles(), (error: Error) => error.message.includes(`"${key}"`));
    // The assertion comes first: git of the test itself would start the program.
    assert.equal(existsSync(trace), false, key);
    git(root, 'config', '--unset-all', key);
  }
  assert.deepEqual(await new GitCli(root, 'none').changedFiles(), []);
});

test('a file of the local .git that changes a diff is refused', async (t) => {
  const root = temporaryRepository(t);
  for (const name of ['attributes', 'grafts']) {
    writeFileSync(join(root, '.git', 'info', name), '');
    await assert.rejects(new GitCli(root, 'none').readBranch('main'), new RegExp(`info/${name} can change what git shows`));
    rmSync(join(root, '.git', 'info', name));
  }
});

test('the adapter passes an argument list with the safe options', async () => {
  const calls: string[][] = [];
  const adapter = new GitCli('/root folder', 'none', async (program, args) => {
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

test('a work branch is deleted with its worktree, also with changed files', async (t) => {
  const root = temporaryRepository(t);
  const adapter = new GitCli(root, 'none');
  const [first, second] = ['sandcastle/ticket-1-x-r1', 'sandcastle/ticket-1-x-r2'];
  const worktree = join(root, '.sandcastle', 'worktrees', 'one');
  git(root, 'worktree', 'add', '-q', '--lock', '-b', first, worktree);
  writeFileSync(join(worktree, 'new.txt'), '');
  git(root, 'branch', second);
  git(root, 'branch', 'sandcastle/ticket-10-x-r1');
  assert.deepEqual(await adapter.workBranches('sandcastle/ticket-1-'), [first, second]);
  await adapter.deleteWorkBranch(first);
  assert.deepEqual(await adapter.workBranches('sandcastle/ticket-1-'), [second]);
  assert.equal(existsSync(worktree), false);
  await adapter.deleteWorkBranch(second);
  assert.deepEqual(await adapter.workBranches('sandcastle/ticket-1-'), []);
});

test('no other branch and no worktree of another folder is deleted', async (t) => {
  const root = temporaryRepository(t);
  const adapter = new GitCli(root, 'none');
  const other = join(temporaryFolder(t), 'work');
  git(root, 'worktree', 'add', '-q', '-b', 'sandcastle/ticket-1-x-r1', other);
  await assert.rejects(adapter.deleteWorkBranch('sandcastle/ticket-1-x-r1'), /is not a folder in .*Remove it yourself/);
  assert.equal(existsSync(other), true);
  await assert.rejects(adapter.deleteWorkBranch('main'), /"main" is not a work branch/);
});

test('a link in place of a worktree is not followed', async (t) => {
  const root = temporaryRepository(t);
  const folder = join(root, '.sandcastle', 'worktrees');
  mkdirSync(folder, { recursive: true });
  const worktree = join(folder, 'one');
  git(root, 'worktree', 'add', '-q', '-b', 'sandcastle/ticket-1-x-r1', worktree);
  const other = join(temporaryFolder(t), 'other');
  renameSync(worktree, other);
  symlinkSync(other, worktree);
  await assert.rejects(new GitCli(root, 'none').deleteWorkBranch('sandcastle/ticket-1-x-r1'), /is not a folder in/);
  assert.equal(existsSync(join(other, 'README.md')), true);
});

test('a delete goes on after a kill during an earlier delete', async (t) => {
  const root = temporaryRepository(t);
  const worktree = join(root, '.sandcastle', 'worktrees', 'one');
  const file = join(worktree, '.git');
  for (const [rest, damaged] of [[file, false], [file, true], [worktree, false]] as const) {
    git(root, 'worktree', 'add', '-q', '-b', 'sandcastle/ticket-1-x-r1', worktree);
    rmSync(rest, { recursive: true });
    if (damaged) writeFileSync(rest, '');
    await new GitCli(root, 'none').deleteWorkBranch('sandcastle/ticket-1-x-r1');
    assert.equal(existsSync(worktree), false);
    assert.equal(git(root, 'branch', '--list', 'sandcastle/*'), '');
  }
});

test('a worktree with a rebase or without a branch is deleted too', async (t) => {
  const root = temporaryRepository(t);
  const adapter = new GitCli(root, 'none');
  const name = 'sandcastle/ticket-1-x-r1';
  const worktree = join(root, '.sandcastle', 'worktrees', 'sandcastle-ticket-1-x-r1');
  for (const state of ['detached', 'rebase']) {
    git(root, 'worktree', 'add', '-q', '-b', name, worktree);
    if (state === 'detached') git(worktree, 'checkout', '-q', '--detach');
    else assert.throws(() => git(worktree, 'rebase', '-q', '--force-rebase', '--root', '--exec', 'false'));
    assert.doesNotMatch(git(root, 'worktree', 'list', '--porcelain'), new RegExp(`branch refs/heads/${name}`), state);
    await adapter.deleteWorkBranch(name);
    assert.equal(existsSync(worktree), false, state);
    assert.deepEqual(await adapter.workBranches('sandcastle/'), []);
  }
});

test('the adapter gets a commit from GitHub without a change of a local ref', async (t) => {
  const origin = temporaryRepository(t);
  const root = join(temporaryFolder(t), 'checkout');
  git(origin, 'clone', '-q', origin, root);
  git(origin, 'commit', '-q', '--allow-empty', '-m', 'Second');
  const sha = git(origin, 'rev-parse', 'HEAD');
  const refs = git(root, 'for-each-ref');
  const adapter = new GitCli(root, 'none');
  await adapter.fetchCommit(sha);
  assert.equal(git(root, 'cat-file', '-t', sha), 'commit');
  assert.equal(git(root, 'for-each-ref'), refs);
  assert.equal(await adapter.contains(sha, git(root, 'rev-parse', 'main')), true);
  assert.equal(await adapter.contains(git(root, 'rev-parse', 'main'), sha), false);
  assert.equal(await adapter.readBranch('main'), git(root, 'rev-parse', 'main'));
  assert.equal(await adapter.readBranch('mai'), null);
  await assert.rejects(adapter.fetchCommit('1'.repeat(40)), GitError);
});

test('the adapter reads the changed files of a commit, and tells a normal file from a link', async (t) => {
  const root = temporaryRepository(t);
  const base = git(root, 'rev-parse', 'HEAD');
  git(root, 'mv', 'README.md', 'new name\n.md');
  mkdirSync(join(root, 'tests'));
  writeFileSync(join(root, 'tests', 'test_a.py'), '');
  symlinkSync('test_a.py', join(root, 'tests', 'test_link.py'));
  git(root, 'add', '.');
  git(root, 'commit', '-q', '-m', 'Second');
  const head = git(root, 'rev-parse', 'HEAD');
  const adapter = new GitCli(root, 'none');
  assert.deepEqual(await adapter.readChanges(base, head), [
    { path: 'README.md', deleted: true },
    { path: 'new name\n.md', deleted: false },
    { path: 'tests/test_a.py', deleted: false },
    { path: 'tests/test_link.py', deleted: false },
  ]);
  assert.equal(await adapter.hasNormalFile(head, 'tests/test_a.py'), true);
  for (const path of ['tests/test_link.py', 'tests', 'tests/test_none.py']) {
    assert.equal(await adapter.hasNormalFile(head, path), false, path);
  }
});

test('a push sends one commit to a work branch of the given address, with the login of gh', async (t) => {
  const origin = temporaryRepository(t);
  const root = temporaryRepository(t);
  const branch = 'sandcastle/ticket-1-x-r1';
  const sha = git(root, 'rev-parse', 'HEAD');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'Not passed');
  git(root, 'branch', branch);
  // An agent can change the remote. The push does not use it.
  git(root, 'remote', 'add', 'origin', temporaryFolder(t));
  const calls: string[][] = [];
  const adapter = new GitCli(root, `file://${origin}`, (program, args) => {
    calls.push([...args]);
    return runProgram(program, args);
  });
  await adapter.push(sha, branch);
  assert.equal(git(origin, 'rev-parse', branch), sha);
  const call = calls.at(-1)!;
  const helpers = call.filter((arg) => arg.startsWith('credential.helper='));
  assert.deepEqual(helpers, ['credential.helper=', 'credential.helper=!gh auth git-credential']);

  for (const name of ['main', 'spec/1-x']) await assert.rejects(adapter.push(sha, name), /is not a work branch/);
  git(root, 'config', `remote.file://${origin}.pushurl`, temporaryFolder(t));
  await assert.rejects(adapter.push(sha, 'sandcastle/ticket-1-x-r2'), /The git config of the repository sets "remote\./);
});
