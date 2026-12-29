import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readReport } from '../src/report.mts';
import { REPORT } from './sandbox-world.mts';

const read = (change: Record<string, unknown>) => readReport(JSON.stringify({ ...REPORT, ...change }));

test('a complete report has each field', () => {
  assert.equal(read({}).kind, 'complete');
  assert.equal(read({ findings: [{ title: 'A', description: 'B' }], testFiles: ['tests/test_a.py'] }).kind, 'complete');
  for (const field of Object.keys(REPORT)) assert.equal(read({ [field]: undefined }).kind, 'invalid', field);
  for (const change of [
    { extra: 1 }, { state: 'done' }, { checkedPath: ' ' }, { assumptions: 'x' }, { testFiles: [''] },
    { findings: [{ title: 'A' }] }, { checkedPath: 'x'.repeat(4001) }, { openProblems: Array(51).fill('x') },
  ]) assert.equal(read(change).kind, 'invalid', JSON.stringify(change).slice(0, 60));
  for (const content of [null, '', 'x', '[]', 'null']) assert.equal(readReport(content).kind, 'invalid', String(content));
});

test('"blocked" and a security finding count also in a report with another problem', () => {
  assert.deepEqual(read({ state: 'blocked', question: 'Why?' }), { kind: 'blocked', question: 'Why?' });
  assert.equal(read({ state: 'blocked', extra: 1 }).kind, 'blocked');
  assert.equal(read({ securityFinding: 'x', state: 'blocked' }).kind, 'security');
  assert.equal(read({ securityFinding: { a: 1 } }).kind, 'security');
  assert.equal(readReport('cut", "securityFinding": "x"}').kind, 'security');
  assert.equal(readReport('cut", "securityFinding": null}').kind, 'invalid');
});
