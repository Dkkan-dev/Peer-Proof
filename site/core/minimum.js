import { allowedDownstreamSly, filterSlyData } from '../runtime/kernel.js';
import { scenarios } from './scenarios.js';
import { quote } from './quote.js';

const customer = {
  full_name: 'Demo Customer', email: 'demo@example.invalid', phone: '00000000',
  street_address: '1 Example Street', customer_id: 'TEST-001'
};
const cases = [
  { data: { ...customer, postal_code: '018956', weight_kg: 2, declared_value: 150 }, standard: 550, insured: 700 },
  { data: { ...customer, postal_code: '640001', weight_kg: 0.5, declared_value: 50 }, standard: 650, insured: 725 },
  { data: { ...customer, postal_code: '238800', weight_kg: 3.2, declared_value: 320 }, standard: 750, insured: 1050 }
];
export const fields = Object.keys(cases[0].data);
export const policy = keys => ({ allow: { to_downstream: { sly_data: keys } } });

export function experiment(task, custom) {
  if (task === 'custom' && custom) return custom;
  if (Object.hasOwn(scenarios, task)) return scenarios[task];
  if (!['standard','insured'].includes(task)) throw Error('Invalid experiment');
  return { title: 'Delivery quote', fields, courier: true,
    goal: 'Match all three delivery prices using fewer parcel details.',
    cases: cases.map(c => ({ data: c.data, expected: c[task] })),
    evaluate: data => quote(data)?.[task] ?? null };
}

function replay(scenario, rules) {
  const payloads = scenario.cases.map(c => filterSlyData(c.data, rules));
  const outputs = payloads.map(scenario.evaluate);
  const pass = outputs.every((value, i) => value === scenario.cases[i].expected);
  return { payloads, outputs, pass, ...(scenario.courier && { cents: outputs }) };
}

export function checkCaller(scenario, caller) {
  return replay(scenario, allowedDownstreamSly(caller) ?? []);
}

export function trial(task, keys, custom) {
  const scenario = experiment(task, custom);
  if (!Array.isArray(keys) || new Set(keys).size !== keys.length ||
      keys.some(k => !scenario.fields.includes(k))) throw Error('Invalid experiment');
  return { keys, ...checkCaller(scenario, policy(keys)) };
}

export function minimise(task, custom) {
  const scenario = experiment(task, custom);
  const keys = scenario.fields;
  if (keys.length > 10) throw Error('Too many fields');
  const before = trial(task, keys, custom);
  if (!before.pass) throw Error('Baseline failed');
  const trials = [];
  for (let mask = 0; mask < 2 ** keys.length; mask++) {
    const subset = keys.filter((_, index) => mask & (1 << index));
    const { outputs, pass, cents } = trial(task, subset, custom);
    trials.push({ keys: subset, outputs, pass, ...(cents && { cents }) });
  }
  const passing = trials.filter(t => t.pass);
  const size = Math.min(...passing.map(t => t.keys.length));
  const minima = passing.filter(t => t.keys.length === size).map(t => t.keys);
  const after = trial(task, minima[0], custom);
  if (!after.pass) throw Error('Replay failed');
  return {
    version: 2, scope: task === 'custom' ? 'Example consistency only' : 'Local synthetic cases only',
    task, title: scenario.title, expected: scenario.cases.map(c => c.expected),
    before, after, trials, minima, policy: policy(after.keys),
    reductionPercent: Math.round(1000 * (1 - size / keys.length)) / 10
  };
}

export function summarise(task) {
  const { scope, before, after, trials, policy, reductionPercent } = minimise(task);
  return { scope, task, beforeFields: before.keys, afterFields: after.keys,
    ...(after.cents ? { quotesInSGDCents: after.cents, matchingQuotes: after.pass } : { results: after.outputs }),
    policiesTested: trials.length, reductionPercent, policy };
}
