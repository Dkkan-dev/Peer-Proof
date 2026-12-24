import assert from 'node:assert/strict';
import test from 'node:test';
import { minimise } from '../site/core/minimum.js';
import { prepareProtectedQuotes, receiveProtectedQuotes, validateQuoteReceipt } from '../site/core/protected-quote.js';

// Holdouts cover postal zones, weight thresholds and insurance bands independently of the optimiser fixtures.
const cases = [
  ['100001', .1, 1, 450, 525], ['599999', 1, 100, 450, 525], ['600000', 1.01, 101, 750, 900],
  ['999999', 2, 200, 750, 900], ['000001', 2.01, 201, 650, 875], ['500000', 4, 400, 750, 1050],
  ['650000', 5, 500, 1050, 1425], ['400000', .75, 99, 450, 525], ['700000', 1.5, 199, 750, 900],
  ['200000', 3, 300, 650, 875], ['800000', 3.01, 301, 950, 1250], ['300000', 6, 600, 950, 1400],
  ['900000', 7, 700, 1250, 1775], ['010001', .01, .01, 450, 525], ['690001', 8.5, 901, 1450, 2200]
];

test('30 paired holdout quote cases preserve results and withhold extra fields', () => {
  for (const task of ['standard', 'insured']) {
    const report = minimise(task);
    for (let index = 0; index < cases.length; index += 3) {
      const batch = cases.slice(index, index + 3);
      const full = batch.map(([postal_code, weight_kg, declared_value]) => ({
        postal_code, weight_kg, declared_value, full_name: 'SYNTHETIC-CANARY', email: 'private@example.invalid',
        phone: '00000000', customer_id: 'TEST', street_address: 'Example Street', unexpected: 'do not share'
      }));
      const expected = batch.map(row => row[task === 'standard' ? 3 : 4]);
      const baseline = receiveProtectedQuotes(task, full);
      assert.deepEqual(baseline.cents, expected);
      const protectedInputs = prepareProtectedQuotes(report, full);
      const received = receiveProtectedQuotes(task, protectedInputs);
      const receipt = validateQuoteReceipt(task, expected, report.after.keys, received);
      assert.ok(receipt.pass);
      assert.ok(received.observedFields.every(fields => fields.length === report.after.keys.length));
      assert.ok(!JSON.stringify(protectedInputs).includes('SYNTHETIC-CANARY'));
    }
  }
});

test('reject a receipt with unexpected, missing, duplicate, or malformed fields and incorrect quotes', () => {
  const report = minimise('standard');
  const receipt = receiveProtectedQuotes('standard', prepareProtectedQuotes(report));
  const approve = candidate => validateQuoteReceipt('standard', report.before.cents, report.after.keys, candidate).pass;
  assert.ok(approve(receipt));
  for (const fields of [['postal_code', 'email'], ['postal_code'], ['postal_code', 'postal_code'], null]) {
    assert.equal(approve({ ...receipt, observedFields: [fields, ...receipt.observedFields.slice(1)] }), false);
  }
  assert.equal(approve({ ...receipt, cents: [0, ...receipt.cents.slice(1)] }), false);
});
