import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GitHubCli, GitHubError } from '../src/github.mts';
import { runProgram, type ProgramResult } from '../src/program.mts';

const ISSUE = { number: 5, title: 'T', body: 'a\r\nb', repository_url: 'https://api.github.com/repos/Owner/repo', state: 'open', status: { id: 3, name: 'Todo' }, labels: [{ name: 'spec', color: 'x' }], id: 9 };

/** The adapter with a fake program gh. `answers` has one result for each call. */
function adapter(...answers: Partial<ProgramResult>[]) {
  const calls: string[][] = [];
  const github = new GitHubCli('owner/repo', async (program, args) => {
    calls.push([program, ...args]);
    return { code: 0, stdout: '', stderr: '', ...answers.shift() };
  });
  return { github, calls };
}

test('an issue is read with gh api and an argument list', async () => {
  const { github, calls } = adapter({ stdout: JSON.stringify(ISSUE) });
  assert.deepEqual(await github.readIssue(5), {
    number: 5, title: 'T', body: 'a\nb', state: 'open', status: 'Todo', labels: ['spec'], isPullRequest: false,
  });
  assert.deepEqual(calls, [['gh', 'api', 'repos/owner/repo/issues/5']]);
});

test('a pull request and an empty body are known', async () => {
  const { github } = adapter({ stdout: JSON.stringify({ ...ISSUE, body: null, pull_request: { url: 'x' } }) });
  const issue = await github.readIssue(5);
  assert.equal(issue?.isPullRequest, true);
  assert.equal(issue?.body, '');
});

test('the sub-issues of all pages are read', async () => {
  const page = Array.from({ length: 100 }, (_, i) => ({ ...ISSUE, number: i + 1 }));
  const { github, calls } = adapter({ stdout: JSON.stringify(page) }, { stdout: JSON.stringify([{ ...ISSUE, number: 101 }]) });
  assert.equal((await github.readSubIssues(5)).length, 101);
  assert.deepEqual(calls.map((call) => call[2]), [
    'repos/owner/repo/issues/5/sub_issues?per_page=100&page=1',
    'repos/owner/repo/issues/5/sub_issues?per_page=100&page=2',
  ]);
});

test('"not found" is null, and each other failure is an error with the message of gh', async () => {
  const missing = { code: 1, stderr: 'gh: Not Found (HTTP 404)' };
  assert.equal(await adapter(missing).github.readIssue(5), null);
  await assert.rejects(adapter(missing).github.readSubIssues(5), GitHubError);
  await assert.rejects(adapter({ code: 1, stderr: 'gh: Bad credentials (HTTP 401)' }).github.readIssue(5), /Bad credentials/);
  await assert.rejects(adapter({ code: null, stderr: 'spawn gh ENOENT' }).github.readIssue(5), /ENOENT/);
  await assert.rejects(adapter({ stdout: '<html>' }).github.readIssue(5), /is not JSON/);
  await assert.rejects(adapter({ stdout: '{"number":5}' }).github.readIssue(5), /unknown form[^]*title/);
});

test('a sub-issue or a blocker of another repository is an error', async () => {
  const blocker = (repository: string) => ({
    stdout: JSON.stringify([{ ...ISSUE, repository_url: `https://api.github.com/repos/${repository}` }]),
  });
  const [issue] = await adapter(blocker('Owner/repo')).github.readBlockers(6);
  assert.deepEqual([issue?.number, issue?.status], [5, 'Todo']);
  await assert.rejects(adapter(blocker('other/repo')).github.readBlockers(6), /blocked_by has #5 of another repository/);
  await assert.rejects(adapter(blocker('other/repo')).github.readSubIssues(6), /sub_issues has #5 of another repository/);
});

const SHA = 'a'.repeat(40);

test('each change is one call with its fields as plain values', async () => {
  const { github, calls } = adapter(
    {}, {}, {}, {}, {}, { stdout: JSON.stringify({ commit: { sha: SHA } }) }, { stdout: '{"number":7}' }, {}, { stdout: JSON.stringify({ sha: SHA, merged: true }) },
    { stdout: '{"number":8}' },
  );
  await github.addLabel(5, 'a b');
  await github.removeLabel(5, 'a b');
  await github.setStatus(5, 'In review');
  await github.createBranch('spec/5-x', SHA);
  await github.deleteBranch('sandcastle/ticket-5-x-r1');
  assert.equal(await github.createFile('b', 'c/5.md', 'é\n', '@file'), SHA);
  assert.equal(await github.openPullRequest({ title: 't', body: '@/etc/passwd', head: 'h', base: 'b' }), 7);
  await github.closePullRequest(7);
  assert.equal(await github.squashMerge(7, SHA, 't', 'm'), SHA);
  assert.equal(await github.createIssue({ title: 't', body: '@b', label: 'l' }), 8);
  assert.deepEqual(calls.map((call) => call.slice(3).join(' ')), [
    'POST repos/owner/repo/issues/5/labels -f labels[]=a b',
    'DELETE repos/owner/repo/issues/5/labels/a%20b',
    'PATCH repos/owner/repo/issues/5 -f status=In review',
    `POST repos/owner/repo/git/refs -f ref=refs/heads/spec/5-x -f sha=${SHA}`,
    'DELETE repos/owner/repo/git/refs/heads/sandcastle/ticket-5-x-r1',
    'PUT repos/owner/repo/contents/c/5.md -f branch=b -f content=w6kK -f message=@file',
    'POST repos/owner/repo/pulls -f title=t -f body=@/etc/passwd -f head=h -f base=b',
    'PATCH repos/owner/repo/pulls/7 -f state=closed',
    `PUT repos/owner/repo/pulls/7/merge -f merge_method=squash -f sha=${SHA} -f commit_title=t -f commit_message=m`,
    'POST repos/owner/repo/issues -f title=t -f body=@b -f labels[]=l',
  ]);
});

test('a missing label or branch is no error, and only a work branch is deleted', async () => {
  await adapter({ code: 1, stderr: 'gh: Label does not exist (HTTP 404)' }).github.removeLabel(5, 'x');
  await adapter({ code: 1, stderr: 'gh: Reference does not exist (HTTP 422)' }).github.deleteBranch('sandcastle/fragment-5');
  await assert.rejects(adapter({ code: 1, stderr: 'gh: Forbidden (HTTP 403)' }).github.removeLabel(5, 'x'), /403/);
  await assert.rejects(adapter({ code: 1, stderr: 'gh: Not mergeable (HTTP 405)' }).github.squashMerge(7, SHA, 't', 'm'), /405/);
  const { github, calls } = adapter();
  for (const name of ['main', 'spec/5-x']) await assert.rejects(github.deleteBranch(name), /is not a work branch/);
  assert.deepEqual(calls, []);
});

test('branches, commits, files and comments are read', async () => {
  const branches = adapter({ stdout: JSON.stringify([{ ref: 'refs/heads/spec/5-x', object: { sha: SHA } }]) });
  assert.deepEqual(await branches.github.findBranches('spec/5-'), [{ name: 'spec/5-x', sha: SHA }]);
  const commit = (verification: unknown) => ({ sha: SHA, commit: { verification } });
  const commits = adapter(
    { stdout: JSON.stringify({ commits: Array(100).fill(commit({ verified: true })) }) },
    { stdout: JSON.stringify({ commits: [commit({ verified: false }), commit(null)] }) },
  );
  const read = await commits.github.readNewCommits('a', 'b');
  assert.deepEqual([read.length, read.filter(({ verified }) => !verified).length], [102, 2]);
  assert.equal(await adapter({ stdout: '{}' }).github.hasFile('a', SHA), true);
  assert.equal(await adapter({ code: 1, stderr: 'gh: Not Found (HTTP 404)' }).github.hasFile('a', SHA), false);
  const comments = adapter({ stdout: JSON.stringify([{ user: null, body: 'a\r\nb', created_at: 'x' }]) });
  assert.deepEqual(await comments.github.readComments(5), [{ author: '', body: 'a\nb', createdAt: 'x' }]);
});

test('the open issues with a label are read without the pull requests', async () => {
  const { github, calls } = adapter({ stdout: JSON.stringify([ISSUE, { ...ISSUE, number: 6, pull_request: {} }]) });
  assert.deepEqual((await github.readOpenIssues('a b')).map(({ number }) => number), [5]);
  assert.equal(calls[0]![2], 'repos/owner/repo/issues?state=open&labels=a%20b&per_page=100&page=1');
});

test('a commit is read with its author, its message and its check', async () => {
  const commit = { message: 'm', verification: { verified: true } };
  const { github, calls } = adapter({ stdout: JSON.stringify({ sha: SHA, author: { login: 'dev' }, commit }) });
  assert.deepEqual(await github.readCommit(SHA), { sha: SHA, verified: true, author: 'dev', message: 'm' });
  assert.equal(calls[0]![2], `repos/owner/repo/commits/${SHA}`);
  // GitHub gives null or an empty object for an author without an account.
  for (const author of [null, {}]) {
    const unknown = adapter({ stdout: JSON.stringify({ sha: SHA, author, commit: { message: 'm', verification: null } }) });
    assert.deepEqual(await unknown.github.readCommit(SHA), { sha: SHA, verified: false, author: '', message: 'm' });
  }
});

test('a merged pull request is known, and one of a fork is left out', async () => {
  const pullRequest = (number: number, state: string, merged_at: string | null, repository: string | null) => ({
    number, state, merged_at, merge_commit_sha: SHA, head: { ref: 'h', sha: SHA, repo: repository && { full_name: repository } },
  });
  const answer = { stdout: JSON.stringify([
    pullRequest(1, 'open', null, 'owner/repo'),
    pullRequest(2, 'closed', null, 'owner/repo'),
    pullRequest(3, 'closed', '2026-12-28T10:00:00Z', 'owner/repo'),
    pullRequest(4, 'open', null, 'stranger/repo'),
    pullRequest(5, 'open', null, null),
  ]) };
  const { github, calls } = adapter(answer, answer);
  assert.deepEqual((await github.readPullRequests('spec/5-x')).map(({ number, state, mergeSha }) => [number, state, mergeSha]), [
    [1, 'open', null], [2, 'closed', null], [3, 'merged', SHA],
  ]);
  assert.equal(calls[0]![2], 'repos/owner/repo/pulls?state=all&base=spec%2F5-x&per_page=100&page=1');
  assert.equal(await github.hasOpenPullRequest('h', 'main'), true);
});

test('a program gets each argument as it is, without a shell', async () => {
  const text = '$(exit 3); `x` "y" \'z\' *';
  const result = await runProgram(process.execPath, ['-e', 'console.log(process.argv[1])', text]);
  assert.deepEqual(result, { code: 0, stdout: `${text}\n`, stderr: '' });
  assert.equal((await runProgram(process.execPath, ['-e', 'process.exit(3)'])).code, 3);
  assert.equal((await runProgram('no-such-program-x', [])).code, null);
});
