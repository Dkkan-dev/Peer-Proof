import { allowedDownstreamSly, filterSlyData } from '../runtime/kernel.js';
import { quote } from './quote.js';

export function prepareProtectedQuotes(report, candidates = report.before.payloads) {
  if (!['standard', 'insured'].includes(report.task) || !report.after.pass) throw Error('Invalid quote policy');
  const allowed = allowedDownstreamSly(report.policy);
  if (!allowed || allowed.length !== report.after.keys.length || allowed.some(key => !report.after.keys.includes(key))) throw Error('Invalid quote sharing rule');
  return candidates.map(data => filterSlyData(data, allowed));
}

export function receiveProtectedQuotes(task, inputs) {
  if (!['standard', 'insured'].includes(task) || !Array.isArray(inputs) || inputs.length !== 3 ||
      inputs.some(input => !input || typeof input !== 'object' || Array.isArray(input))) return null;
  return {
    cents: inputs.map(input => quote(input)?.[task] ?? null),
    observedFields: inputs.map(input => Object.keys(input).sort())
  };
}

export function validateQuoteReceipt(task, expected, allowed, receipt) {
  const { cents, observedFields } = receipt;
  const valid = Array.isArray(cents) && cents.length === expected.length && cents.every(Number.isSafeInteger) &&
    Array.isArray(observedFields) && observedFields.length === expected.length && observedFields.every(fields =>
      Array.isArray(fields) && fields.length === allowed.length && new Set(fields).size === fields.length && fields.every(field => allowed.includes(field)));
  return { task, pass: valid && cents.every((value, index) => value === expected[index]), expected,
    ...(valid && { cents, observedFields }), reducedFields: allowed };
}
