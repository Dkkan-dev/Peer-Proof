import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { compileLivePolicy } from '../site/core/live-policy.js';
import { cases, extensions } from '../workbench/extended-cases.js';
import { compare } from '../workbench/check-rule.mjs';

const load = async name => JSON.parse(await readFile(new URL('../evidence/'+name,import.meta.url)));
const suite = await load('extended-2026-12-24T07-57-13-012Z.json');
const reuse = await load('caller-reuse-2026-12-24T07-59-18-835Z.json');
const sorted = row => JSON.stringify(Object.entries(row).sort(([a],[b])=>a.localeCompare(b)));

for (const entry of suite.results) {
  test('reproduce recorded action decisions for ' + entry.name, async () => {
    const {training,holdouts,action,result} = entry;
    assert.deepEqual(training,cases[entry.name].training);
    assert.deepEqual(holdouts,cases[entry.name].holdouts);
    const responses = new Map();
    function capture(row,call) {
      const args=Object.fromEntries(call.fields.map(k=>[k,row[k]]));
      assert.ok(!Object.hasOwn(args,'customerRef') && !Object.hasOwn(args,'email'));
      responses.set(sorted(args),call.value);
    }
    const rows=[...training,...holdouts];
    result.baseline.forEach((call,i)=>capture(rows[i],call));
    result.attempts.forEach(a=>a.results?.forEach((call,i)=>capture(training[i],call)));
    result.pairs?.forEach((p,i)=>capture(holdouts[i],p.actual));
    const replay = await compileLivePolicy(action,training,holdouts,async args=>responses.get(sorted(args)));
    assert.equal(replay.calls,result.calls);
    assert.deepEqual(replay.policy,result.policy);
    assert.deepEqual(replay.pairs?.map(p=>p.match),result.pairs?.map(p=>p.match));
    if(entry.name==='tolerance'){
      assert.equal(replay.verified,false);
      assert.equal(replay.baseline.at(-1).value.ok,false);
      assert.equal(replay.attempts.length,0);
    }
  });
}

for (const {name,initial,revised,deliveries,callerSpec} of reuse.results) {
  test('separate caller reuses repaired ' + name + ' rule on two independent inputs', () => {
    const plan=extensions[name];
    assert.equal(initial.result.policy,null);
    assert.deepEqual(initial.result.pairs.map(p=>p.match),[true,true,false,true]);
    assert.deepEqual(revised.training,[...initial.training,initial.holdouts[plan.index]]);
    assert.deepEqual(revised.holdouts,plan.fresh);
    const {target,manifestHash,action}=revised;
    const fields=callerSpec.allow.to_downstream.sly_data;
    const approved={target,manifestHash,action,fields};
    assert.equal(compare(approved,revised),4);
    assert.throws(()=>compare(approved,initial),/No verified rule/);
    assert.ok(fields.includes(plan.field));
    const seen=new Set();
    const normalize=({customerRef,email,...args})=>sorted(args);
    for(const row of [...initial.training,...initial.holdouts,...revised.holdouts,...deliveries.map(d=>d.input)]){
      assert.ok(!seen.has(normalize(row)));
      seen.add(normalize(row));
    }
    assert.equal(deliveries.length,2);
    for(const {input,sent,actual,expected} of deliveries){
      assert.deepEqual(sent,Object.fromEntries(fields.map(k=>[k,input[k]])));
      assert.deepEqual(actual,expected);
      assert.ok(Object.keys(sent).length<Object.keys(input).length);
    }
  });
}
