import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GitHubCli, GitHubError } from '../src/github.mts';
import { runProgram, type ProgramResult } from '../src/program.mts';

const ISSUE = { number: 5, title: 'T', body: 'a\r\nb', state: 'open', labels: [{ name: 'spec', color: 'x' }], id: 9 };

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
    number: 5, title: 'T', body: 'a\nb', state: 'open', labels: ['spec'], isPullRequest: false,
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

test('a program gets each argument as it is, without a shell', async () => {
  const text = '$(exit 3); `x` "y" \'z\' *';
  const result = await runProgram(process.execPath, ['-e', 'console.log(process.argv[1])', text]);
  assert.deepEqual(result, { code: 0, stdout: `${text}\n`, stderr: '' });
  assert.equal((await runProgram(process.execPath, ['-e', 'process.exit(3)'])).code, 3);
  assert.equal((await runProgram('no-such-program-x', [])).code, null);
});
