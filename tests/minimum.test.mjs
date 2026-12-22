import test from 'node:test';
import assert from 'node:assert/strict';
import { minimise, summarise, trial, fields } from '../site/core/minimum.js';
import { allowedDownstreamSly, filterSlyData } from '../site/runtime/kernel.js';

for (const [task, extra, prices] of [
  ['standard', [], [550,650,750]], ['insured', ['declared_value'], [700,725,1050]]
]) {
  test(task + ' searches every subset and replays the smallest passing rule', () => {
    const result = minimise(task);
    const keys = ['postal_code', 'weight_kg', ...extra];
    assert.equal(result.trials.length, 256);
    assert.equal(new Set(result.trials.map(t => t.keys.join(','))).size, 256);
    assert.deepEqual(result.before.cents, prices);
    assert.deepEqual(result.after.cents, prices);
    assert.deepEqual(result.after.keys, keys);
    for (const t of result.trials) assert.equal(t.pass, keys.every(k => t.keys.includes(k)));
    for (const [i, input] of result.before.payloads.entries()) {
      const output = filterSlyData(input, allowedDownstreamSly(result.policy));
      assert.deepEqual(Object.keys(output), keys);
      assert.deepEqual(output, result.after.payloads[i]);
    }
    const summary = summarise(task);
    assert.equal(summary.reductionPercent, extra.length ? 62.5 : 75);
    assert.equal(summary.matchingQuotes, true);
    assert.ok(!JSON.stringify(summary).includes('demo@example.invalid'));
  });
}
test('reject unsupported services, unknown keys and duplicate fields', () => {
  assert.throws(() => trial('express', fields));
  assert.throws(() => trial('standard', ['secret']));
  assert.throws(() => trial('standard', ['email','email']));
  assert.equal(trial('standard', []).pass, false);
});
