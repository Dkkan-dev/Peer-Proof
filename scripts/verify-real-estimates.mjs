import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { ChromeSession } from '../../upstream-reference/conformance/chrome_session.mjs';
import { GuardProxy } from '../../upstream-reference/conformance/guard_proxy.mjs';

const peer = 'http://127.0.0.1:8080';
const target = 'https://theolan-agentified.vercel.app';
const proxy = new GuardProxy({ localOrigins: [peer] });
const port = await proxy.start();
proxy.allow(new URL(target).hostname, 443);
const chrome = new ChromeSession(ChromeSession.locate(), { proxyPort: port });
try {
  await chrome.start();
  const browser = chrome.pipe;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  await send('Page.enable', {});
  await send('Page.navigate', { url: peer });
  const until = Date.now() + 20000;
  while (Date.now() < until) {
    const ready = await send('Runtime.evaluate', { expression: 'location.origin === ' + JSON.stringify(peer) + ' && document.readyState === "complete"', returnByValue: true });
    if (ready.result.value) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  const response = await send('Runtime.evaluate', {
    expression: `(async () => {
      const { ActionBridgeClient } = await import('/runtime/action-transport.js');
      const { filterSlyData, allowedDownstreamSly } = await import('/runtime/kernel.js');
      const { policy } = await import('/core/minimum.js');
      const base = ${JSON.stringify(target)};
      const client = new ActionBridgeClient(base + '/bridge/action-bridge.html', 'The Olan Alum-int');
      try {
        await client.connect();
        const catalog = await client.request('catalog');
        const action = catalog.find(a => a.name === 'estimate_price');
        if (!action || action.effect !== 'read' || action.availability !== 'bridge') throw Error('Public read action unavailable');
        let seq = 0;
        const call = async args => {
          try {
            const value = await client.request('execute', { name: action.name, args, requestId: 'peerproof-external-estimates-' + (++seq), slyData: {} });
            return { args, ok: value?.ok === true, value };
          } catch (error) { return { args, ok: false, error: String(error.message).slice(0, 300) }; }
        };
        const same = (a,b) => a.ok && b.ok && JSON.stringify(a.value) === JSON.stringify(b.value);
        const properties = action.inputSchema.properties;
        const productId = properties.product_id.enum[0];
        const sample = { product_id: productId, width_m: 1.2, height_m: 1.5 };
        const omitted = await call(sample);
        if (!omitted.ok) throw Error('Baseline without optional finish failed.');
        const variants = [];
        for (const finish of properties.finish.enum) variants.push(await call({ ...sample, finish }));
        const matching = variants.find(v => same(v, omitted));
        const different = variants.find(v => v.ok && v.value.estimate_kes !== omitted.value.estimate_kes);
        if (!matching || !different) throw Error('No price-changing finish in this product.');
        const experiments = [];
        for (const task of [{ name: 'default finish estimate', finish: matching.args.finish }, { name: 'specified finish estimate', finish: different.args.finish }]) {
          const full = { ...sample, finish: task.finish };
          const keys = Object.keys(full);
          const reference = await call(full);
          const trials = [];
          for (let mask = 0; mask < 16; mask++) {
            const subset = keys.filter((_,i) => mask & (1<<i));
            const result = await call(filterSlyData(full, subset));
            trials.push({ keys: subset, ...result, matches: same(result, reference) });
          }
          const minimal = trials.filter(t => t.matches).sort((l,r) => l.keys.length-r.keys.length)[0];
          if (!minimal) throw Error('No matching policy.');
          const rule = policy(minimal.keys);
          const holdouts = [];
          for (const dims of [{ width_m: 0.9, height_m: 1.8 }, { width_m: 2.4, height_m: 1.1 }]) {
            const draft = { ...full, ...dims, name: 'Fictional customer', email: 'test@example.invalid', phone: '00000000' };
            const expected = await call({ ...full, ...dims });
            const actual = await call(filterSlyData(draft, allowedDownstreamSly(rule)));
            holdouts.push({ expected, actual, match: same(expected,actual) });
          }
          experiments.push({ name: task.name, reference, policy: rule, trials, holdouts });
        }
        return { action: action.name, schema: action.inputSchema, omitted, variants, experiments };
      } finally { client.dispose(); }
    })()`,
    awaitPromise: true, returnByValue: true
  });
  assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
  const result = response.result.value;
  assert.equal(result.experiments.length, 2);
  assert.ok(result.experiments.every(x => x.holdouts.every(h => h.match)));
  assert.equal(result.experiments[0].policy.allow.to_downstream.sly_data.length, 3);
  assert.equal(result.experiments[1].policy.allow.to_downstream.sly_data.length, 4);
  const evidence = { source: target, recordedAt: new Date().toISOString(), scope: 'Live independent business read-only price-estimate action via the reference Open Agentic Web action bridge, synthetic parcel-independent dimensions, public price estimates. Full outputs compared; no model keys, contact actions or bookings.', ...result };
  await writeFile(new URL('../evidence/independent-business-estimates-2026-12-23.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence.experiments.map(e => ({ name: e.name, estimate: e.reference.value.estimate_kes, policy: e.policy, tried: e.trials.length, holdouts: e.holdouts.map(h=>({ match:h.match, estimate:h.actual.value.estimate_kes, sentFields:Object.keys(h.actual.args) })) })),null,2));
} finally {
  await chrome.stop();
  await proxy.stop();
}
