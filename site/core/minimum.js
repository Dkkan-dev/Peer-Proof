import { allowedDownstreamSly, filterSlyData } from '../runtime/kernel.js';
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

export function trial(task, keys) {
  if (!['standard','insured'].includes(task) || !Array.isArray(keys) ||
      new Set(keys).size !== keys.length || keys.some(k => !fields.includes(k))) throw new Error('Invalid experiment');
  const rules = allowedDownstreamSly(policy(keys));
  const payloads = cases.map(c => filterSlyData(c.data, rules));
  const cents = payloads.map(data => quote(data)?.[task] ?? null);
  return { keys, payloads, cents, pass: cents.every((value, i) => value === cases[i][task]) };
}

// Exhaustive for eight fields. Keep every result so a reviewer can check minimality.
export function minimise(task) {
  const before = trial(task, fields);
  if (!before.pass) throw new Error('Baseline failed');
  const trials = [];
  for (let mask = 0; mask < 2 ** fields.length; mask++) {
    const keys = fields.filter((_, index) => mask & (1 << index));
    const { cents, pass } = trial(task, keys);
    trials.push({ keys, cents, pass });
  }
  const best = trials.filter(t => t.pass).sort((a,b) => a.keys.length - b.keys.length)[0];
  const after = trial(task, best.keys);
  if (!after.pass) throw new Error('Replay failed');
  return {
    version: 1, scope: 'Synthetic courier tariff v1, three local cases only', task,
    before, after, trials, policy: policy(after.keys),
    reductionPercent: (1 - after.keys.length / fields.length) * 100
  };
}

export function summarise(task) {
  const { scope, before, after, trials, policy, reductionPercent } = minimise(task);
  return { scope, task, beforeFields: before.keys, afterFields: after.keys, quotesInSGDCents: after.cents,
    matchingQuotes: after.pass, policiesTested: trials.length, reductionPercent, policy };
}
