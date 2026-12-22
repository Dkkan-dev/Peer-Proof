import assert from 'node:assert/strict';
import test from 'node:test';
import { minimise, trial } from '../site/core/minimum.js';
import { framesFor, scoreGuess } from '../site/core/play.js';
import { parseDraft, labActions } from '../site/core/assistant-lab.js';
import { example, customScenario } from '../site/core/scenarios.js';

test('reduction frames preserve results and stop at the computed minimum', () => {
  for (const task of ['standard','insured','travel','hotel','shopping','appointments','recruitment']) {
    const report = minimise(task);
    const frames = framesFor(report);
    assert.deepEqual(frames[0].keys,report.before.keys);
    assert.deepEqual(frames.at(-1).keys,report.after.keys);
    for (const f of frames) assert.ok(trial(task,f.keys).pass);
    assert.match(scoreGuess(task,report.before.keys),/Try removing/);
    assert.match(scoreGuess(task,report.after.keys),/Minimum matched/);
    assert.match(scoreGuess(task,[]),/changed/);
  }
});
test('accept any equally small working solution', () => {
  const draft = customScenario({title:'Find',fields:['a','b'],rows:[['1','2','East'],['2','1','West']]});
  for (const k of ['a','b']) assert.match(scoreGuess('custom',[k],draft),/Minimum matched/);
});
test('assistant drafts use validated data and expose no remote actions', () => {
  assert.deepEqual(parseDraft(JSON.stringify(example)),example);
  for (const draft of [null, '{}', 'x'.repeat(12001),JSON.stringify({...example,fields:['__proto__']})])
    assert.throws(() => parseDraft(draft));
  const list = [];
  labActions({register:a=>list.push(a)});
  assert.equal(list.length,2);
  assert.ok(list.every(a=>!a.callerOrigins && !a.availability));
});
