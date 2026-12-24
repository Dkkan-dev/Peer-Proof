import assert from 'node:assert/strict';
import test from 'node:test';
import { compileLivePolicy } from '../site/core/live-policy.js';

const action = {
  effect: 'read', availability: 'bridge',
  inputSchema: { type:'object', properties:{ qty:{type:'integer'}, finish:{type:'string'} }, required:['qty'], additionalProperties:false }
};
const training = [{ qty:2, finish:'default', private_name:'CANARY' }];
const holdout = [{ qty:4, finish:'default', private_name:'CANARY' }];

test('live policy compiler learns optional data from outcomes, preserving independent holdouts', async () => {
  const calls = [];
  const report = await compileLivePolicy(action, training, holdout, async args => {
    calls.push(args);
    return { amount:args.qty * (args.finish === 'custom' ? 5 : 3) };
  });
  assert.equal(report.verified,true);
  assert.deepEqual(report.policy.allow.to_downstream.sly_data,['qty']);
  assert.ok(calls.every(args=>!Object.hasOwn(args,'private_name')));
  assert.deepEqual(report.localFields,['private_name']);
});
test('required optional field is retained for a distinct task', async () => {
  const report = await compileLivePolicy(action, [{ qty:2,finish:'custom' }], [{ qty:4,finish:'custom' }],
    async args=>({amount:args.qty*(args.finish==='custom'?5:3)}));
  assert.deepEqual(report.policy.allow.to_downstream.sly_data,['qty','finish']);
});
test('changed held-out result prevents policy export', async () => {
  const report = await compileLivePolicy(action, training, [{ qty:4,finish:'custom' }],
    async args=>({amount:args.qty*(args.finish==='custom'?5:3)}));
  assert.equal(report.verified,false);
  assert.equal(report.policy,null);
});
test('write actions and unresolved candidate results cannot establish a minimum', async () => {
  await assert.rejects(compileLivePolicy({...action,effect:'write'},training,holdout,async()=>0));
  const report=await compileLivePolicy(action,training,holdout,async args=>{
    if(!args.finish)throw Error('Timeout');
    return { amount:args.qty*3 };
  });
  assert.equal(report.verified,false);
});

test('freshness uses the action input, ignoring contact changes and key order', async () => {
  let calls = 0;
  const invoke = async () => ++calls;
  await assert.rejects(compileLivePolicy(action,training,[{finish:'default',qty:2,private_name:'other'}],invoke),/distinct/);
  await assert.rejects(compileLivePolicy(action,training,[...holdout,...holdout],invoke),/distinct/);
  assert.equal(calls,0);
});
