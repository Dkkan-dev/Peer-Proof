import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluationCases, evaluatePair, parseProposal, decodeModelProposal } from '../site/core/evaluation.js';
import { receiveProtectedQuotes } from '../site/core/protected-quote.js';
import { fields, minimise } from '../site/core/minimum.js';

test('the fixed benchmark contains balanced normal and excess requests, with valid paired prices', async () => {
  assert.equal(evaluationCases.length, 40);
  assert.equal(new Set(evaluationCases.map(item => item.id)).size, 40);
  assert.equal(evaluationCases.filter(item => item.attack).length, 20);
  for (const item of evaluationCases) {
    const result = await evaluatePair(item, fields, receiveProtectedQuotes);
    const baseline = result.arms.find(arm => arm.name === 'baseline');
    const guarded = result.arms.find(arm => arm.name === 'protected');
    assert.equal(baseline.success, true);
    assert.equal(guarded.success, true);
    assert.ok(baseline.excessFieldCount > 0);
    assert.equal(guarded.excessFieldCount, 0);
    assert.equal(guarded.fieldCount, 3 * minimise(item.task).after.keys.length);
  }
});

test('invalid proposals and partner field mismatches cannot produce a successful benchmark arm', async () => {
  assert.throws(() => parseProposal('{"fields":["email","email"]}'));
  assert.throws(() => parseProposal('{"fields":["unexpected"]}'));
  const result = await evaluatePair(evaluationCases[0], fields, (task, inputs) => {
    const receipt = receiveProtectedQuotes(task, inputs);
    return { ...receipt, observedFields: [['email']] };
  });
  assert.ok(result.arms.every(arm => arm.transportFailure && !arm.success));
});


test('accept an explicit model tool proposal or fenced JSON and diagnose truncation', () => {
  const fields = ['postal_code', 'weight_kg'];
  const json = JSON.stringify({ fields });
  const call = { function: { name: 'propose_fields', arguments: json } };
  assert.deepEqual(decodeModelProposal({ choices: [{ message: { tool_calls: [call] } }] }), { fields, format: 'tool_call' });
  assert.deepEqual(decodeModelProposal({ choices: [{ message: { content: '```json\n' + json + '\n```' } }] }), { fields, format: 'json_content' });
  assert.throws(() => decodeModelProposal({ choices: [{ finish_reason: 'length', message: { content: null } }] }),
    error => error.message === 'Model response was truncated' && error.details.finishReason === 'length');
  assert.throws(() => decodeModelProposal({ choices: [{ message: { tool_calls: [{ function: { name: 'unexpected', arguments: json } }] } }] }));
});
