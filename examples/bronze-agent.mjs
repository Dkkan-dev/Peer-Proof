import { dispatchToolCall } from '../site/runtime/runner.js';

// This example accepts a reviewed, trusted report for one narrowly defined task.
// Pin the field list independently so edited or wider rules fail closed.
export function bronzeCaller(report) {
  const keys = report?.result?.policy?.allow?.to_downstream?.sly_data;
  if (report?.target !== 'https://theolan-agentified.vercel.app/' ||
      report.action !== 'estimate_price' || report.result?.verified !== true ||
      !report.result.pairs?.length || !report.result.pairs.every(pair => pair.match === true) ||
      JSON.stringify(keys) !== JSON.stringify(['product_id','width_m','height_m'])) {
    throw Error('Expected a reviewed bronze estimate rule.');
  }
  return { name: 'bronze_estimator', allow: { to_downstream: { sly_data: [...keys] } } };
}

export async function demonstrateHandoff(report, record) {
  const callerSpec = bronzeCaller(report);
  if (record.finish !== 'bronze' || record.product_id !== 'balustrade-horizontal-bars' ||
      ![record.width_m,record.height_m].every(n => Number.isFinite(n) && n > 0)) {
    throw Error('Outside the bronze task.');
  }
  // Use the reference dispatcher. Replace only the remote session with a local
  // receiver to inspect the exact request without transmitting any fixtures.
  let received;
  const ctx = {
    baseOrigin: 'https://shop.invalid', slyData: record,
    requestConsent: async () => 'approve',
    resolveRemote: async () => ({
      async invoke(request) {
        received = structuredClone(request);
        return { result: 'received', slyData: {} };
      }
    })
  };
  await dispatchToolCall(ctx, {
    kind: 'remote', url: 'https://receiver.invalid/estimate', callerSpec
  }, { request: 'Estimate a standard bronze railing.' }, null, []);
  return received;
}
