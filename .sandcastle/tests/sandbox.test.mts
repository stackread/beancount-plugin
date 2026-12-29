import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkTokenFile, createSeatbelt, quote } from '../src/sandbox.mts';
import { temporaryFolder } from './temporary-repository.mts';

test('the file .env has only the token, and a message never shows its text', (t) => {
  const folder = temporaryFolder(t);
  const check = (text: string) => {
    writeFileSync(join(folder, '.env'), text);
    checkTokenFile(folder);
  };
  assert.throws(() => checkTokenFile(folder), /is missing/);
  check('# a comment\n\nCLAUDE_CODE_OAUTH_TOKEN="x"\n');
  // A token of the environment does not count.
  const before = process.env['CLAUDE_CODE_OAUTH_TOKEN'];
  t.after(() => {
    if (before === undefined) delete process.env['CLAUDE_CODE_OAUTH_TOKEN'];
    else process.env['CLAUDE_CODE_OAUTH_TOKEN'] = before;
  });
  process.env['CLAUDE_CODE_OAUTH_TOKEN'] = 'x';
  for (const empty of ['CLAUDE_CODE_OAUTH_TOKEN=\n', 'CLAUDE_CODE_OAUTH_TOKEN=""\n', '']) {
    assert.throws(() => check(empty), /has no value/);
  }
  for (const other of ['GH_TOKEN=secret\nCLAUDE_CODE_OAUTH_TOKEN=x', 'export CLAUDE_CODE_OAUTH_TOKEN=secret']) {
    assert.throws(() => check(other), (error: Error) => /another variable/.test(error.message) && !/secret/.test(error.message));
  }
});

test('Seatbelt gives a clear message on another system', { skip: process.platform === 'darwin' }, () => {
  assert.throws(createSeatbelt, { name: 'Refusal', message: /needs macOS/ });
});

test('a quoted value is one word of the shell', () => {
  assert.equal(quote(`a'b $(c)`), `'a'\\''b $(c)'`);
});
