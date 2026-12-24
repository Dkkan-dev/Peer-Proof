import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readOnlyActions } from '../site/core/live-policy.js';
import { bronzeCaller, demonstrateHandoff } from '../examples/bronze-agent.mjs';

const { outcomes } = JSON.parse(await readFile(new URL('../evidence/workbench-validation-2026-12-24.json', import.meta.url)));
const bronze = outcomes[0].report;

test('discovery excludes writes, irreversible actions, unknown effects and local reads', () => {
  const read = { name: 'quote', effect: 'read', availability: 'bridge' };
  assert.deepEqual(readOnlyActions([read,
    ...['write','irreversible','unknown'].map(effect => ({ ...read, name: effect, effect })),
    { ...read, name: 'local', availability: 'local' }
  ]), [read]);
  assert.throws(() => readOnlyActions([read, { ...read, effect: 'write' }]), /duplicate/);
});

test('reference remote dispatcher applies the exported policy to the calling agent', async () => {
  for (const row of bronze.holdouts) {
    const received = await demonstrateHandoff(bronze, { ...row, extra: 'CANARY' });
    const { product_id, width_m, height_m } = row;
    assert.deepEqual(received.sly_data, { product_id, width_m, height_m });
    assert.doesNotMatch(JSON.stringify(received), /CANARY|demo@example|Fictional customer|00000000/);
  }
});

test('consumer refuses failed, wider, unrelated and off-task inputs', async () => {
  for (const { report } of outcomes.slice(1)) assert.throws(() => bronzeCaller(report));
  const altered = structuredClone(bronze);
  altered.result.policy.allow.to_downstream.sly_data = true;
  assert.throws(() => bronzeCaller(altered));
  await assert.rejects(demonstrateHandoff(bronze, outcomes[1].report.holdouts[0]), /Outside/);
});
