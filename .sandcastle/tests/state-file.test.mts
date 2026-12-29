import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { StateFile } from '../src/state-file.mts';
import { temporaryFolder } from './temporary-repository.mts';

test('the file keeps the round, the tries, the counters, the passed commit and the order', (t) => {
  const folder = temporaryFolder(t);
  assert.equal(StateFile.open(folder, 10), null);
  const file = StateFile.create(folder, 10, 2);
  file.change({ failures: { 'a test': 2 }, owners: { 12: 11 } });
  file.changeTicket(11, { tries: 1, passedSha: 'abc' });
  const read = StateFile.open(folder, 10)!;
  assert.deepEqual(read.state, file.state);
  assert.deepEqual([read.state.round, read.state.failures, read.state.owners], [2, { 'a test': 2 }, { 12: 11 }]);
  assert.deepEqual([read.ticket(11).tries, read.ticket(11).passedSha], [1, 'abc']);
  assert.deepEqual(readdirSync(folder), ['state-10.json']);
});

test('a file that the program cannot read is refused and stays', (t) => {
  const folder = temporaryFolder(t);
  const path = join(folder, 'state-10.json');
  for (const [text, message] of [
    ['{', /is not JSON/],
    ['{"spec":10}', /unknown form[^]*round/],
    ['{"spec":11,"round":1,"start":null,"tickets":{},"failures":{},"owners":{}}', /it is for spec #11/],
  ] as const) {
    writeFileSync(path, text);
    assert.throws(() => StateFile.open(folder, 10), message);
    assert.equal(readFileSync(path, 'utf8'), text);
  }
});
