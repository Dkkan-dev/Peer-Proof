import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare } from '../workbench/check-rule.mjs';

const { outcomes } = JSON.parse(readFileSync(new URL('../evidence/workbench-validation-2026-12-24.json', import.meta.url)));
test('downloadable checker accepts the bronze run and blocks drift, failed evidence and unlisted arguments', () => {
  const {target,action,manifestHash,result} = outcomes[0].report;
  const baseline = {target,action,manifestHash,fields:result.candidate};
  const run = (data,expected) => {
    if (expected === 0) assert.equal(compare(baseline,data),4);
    else assert.throws(() => compare(baseline,data));
  };
  run(outcomes[0].report,0);
  run(outcomes[1].report,1);
  run(outcomes[4].report,1);
  run({...outcomes[0].report,manifestHash:'changed'},1);
  run({...outcomes[0].report,recordedReplay:true},1);
  const forged = structuredClone(outcomes[0].report);
  forged.result.pairs[0].actual.fields.push('email');
  run(forged,1);
  const changed = structuredClone(outcomes[0].report);
  changed.result.pairs[0].actual.value.estimate_kes++;
  run(changed,1);
});
