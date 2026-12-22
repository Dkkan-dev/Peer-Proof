import test from 'node:test';
import assert from 'node:assert/strict';
import { experiment, minimise, checkCaller, trial } from '../site/core/minimum.js';
import { example, customScenario } from '../site/core/scenarios.js';

for (const [task, keys] of Object.entries({
  travel: ['origin','destination','date'], hotel: ['night','guests'],
  shopping: ['subtotal','membership'], appointments: ['provider','day'], recruitment: ['skill','years']
})) {
  test(task + ' matches reference examples with only the necessary fields', () => {
    const report = minimise(task);
    assert.deepEqual(report.minima, [keys]);
    assert.deepEqual(report.expected, report.after.outputs);
    assert.equal(report.trials.length, 256);
    for (const k of keys) assert.equal(trial(task,keys.filter(x => x !== k)).pass, false);
  });
}

test('custom examples detect ambiguity, ties, conflicting rows and constant results', () => {
  const run = rows => minimise('custom', customScenario({ title:'Route', fields:['area','zone'], rows }));
  assert.deepEqual(minimise('custom', customScenario(example)).minima, [['area','diet']]);
  const report = run([['west','A','mint'],['east','B','leaf']]);
  assert.deepEqual(report.minima, [['area'],['zone']]);
  assert.deepEqual(report.trials[0].outputs, [null,null]);
  assert.throws(() => run([['west','A','mint'],['west','A','leaf']]), /Identical/);
  assert.deepEqual(run([['one','A','mint'],['two','B','mint']]).minima, [[]]);
});

test('bound custom inputs and reject duplicate or reserved field names', () => {
  for (const fields of [['x','x'], ['constructor'], ['__proto__'], Array.from({length:11},(_,i) => 'k'+i)]) {
    assert.throws(() => customScenario({ ...example, fields }), /unique/);
  }
  assert.throws(() => customScenario({ ...example, rows: [] }), /Complete/);
});

test('caller check respects downstream precedence and renaming without executing network code', () => {
  const scenario = experiment('hotel');
  assert.equal(checkCaller(scenario,{ allow:{ sly_data:true } }).pass,true);
  assert.equal(checkCaller(scenario,{ allow:{ sly_data:true,to_downstream:{ sly_data:[] } } }).pass,false);
  assert.equal(checkCaller(scenario,{ allow:{ sly_data:{ night:'date',guests:true } } }).pass,false);
});
