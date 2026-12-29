import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { withLock } from '../src/lock.mts';
import { runProgram } from '../src/program.mts';
import { temporaryFolder } from './temporary-repository.mts';

test('a second build of the same spec is refused while the first one runs', async (t) => {
  const folder = temporaryFolder(t);
  const lock = (spec: number, action: () => Promise<unknown>) => withLock(folder, spec, runProgram, action);
  await lock(10, async () => {
    await assert.rejects(lock(10, async () => assert.fail()), /A build of spec #10 runs already, with the process number \d+/);
    await lock(11, async () => {});
    assert.deepEqual(readdirSync(folder), ['lock-10.json']);
  });
  await assert.rejects(lock(10, () => Promise.reject(new Error('stop'))), /stop/);
  assert.deepEqual(readdirSync(folder), []);
});

test('the lock of a killed build goes away, also when another program has its number now', async (t) => {
  const folder = temporaryFolder(t);
  for (const old of [{ pid: 2 ** 22 + 1, command: 'node main.mts' }, { pid: process.pid, command: 'node main.mts' }]) {
    writeFileSync(join(folder, 'lock-10.json'), JSON.stringify(old));
    assert.equal(await withLock(folder, 10, runProgram, async () => 'ran'), 'ran');
    assert.deepEqual(readdirSync(folder), []);
  }
});

test('an unknown lock file and a missing "ps" are refused', async (t) => {
  const folder = temporaryFolder(t);
  writeFileSync(join(folder, 'lock-10.json'), 'x');
  await assert.rejects(withLock(folder, 10, runProgram, async () => {}), /unknown form/);
  const missing = async () => ({ code: null, stdout: '', stderr: 'ENOENT' });
  await assert.rejects(withLock(folder, 11, missing, async () => {}), /"ps" did not start/);
});
