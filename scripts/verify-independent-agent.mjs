import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { ChromeSession } from '../../upstream-reference/conformance/chrome_session.mjs';
import { GuardProxy } from '../../upstream-reference/conformance/guard_proxy.mjs';

const peer = 'http://127.0.0.1:8080';
const target = 'https://qinshihuangtheconqueror.github.io/guardrail-agentic-web';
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
      const client = new ActionBridgeClient(base + '/bridge/action-bridge.html', 'GuardRail CI');
      try {
        await client.connect();
        const catalog = await client.request('catalog');
        const action = catalog.find(a => a.name === 'calculate_regression_roi');
        if (!action || action.effect !== 'read' || action.availability !== 'bridge') throw Error('Read-only action unavailable');
        const required = ['monthlyPrs','hourlyCostUsd','minutesSavedPerPr'];
        const fixture = { monthlyPrs: 40, hourlyCostUsd: 120, minutesSavedPerPr: 60 };
        const extra = { full_name: 'SYNTHETIC PERSON', email: 'synthetic@example.invalid', customer_id: 'TEST-001' };
        let seq = 0;
        const call = async args => {
          try { return { sentFields: Object.keys(args), ok: true, value: await client.request('execute', { name: action.name, args, requestId: 'peerproof-independent-test-' + (++seq), slyData: {} }) }; }
          catch (error) { return { sentFields: Object.keys(args), ok: false, error: String(error.message).slice(0, 300) }; }
        };
        const baseline = await call(fixture);
        if (!baseline.ok) throw Error('Independent baseline failed: ' + baseline.error);
        const trials = [];
        for (let mask = 0; mask < 8; mask++) {
          const keys = required.filter((_, i) => mask & (1 << i));
          const candidate = await call(filterSlyData(fixture, keys));
          trials.push({ keys, ...candidate, matches: candidate.ok && JSON.stringify(candidate.value) === JSON.stringify(baseline.value) });
        }
        const best = trials.filter(t => t.matches).sort((a,b) => a.keys.length - b.keys.length)[0];
        if (!best) throw Error('No successful subset.');
        const rule = policy(best.keys);
        const holdouts = [];
        for (const row of [{ monthlyPrs: 12, hourlyCostUsd: 80, minutesSavedPerPr: 45 },{ monthlyPrs: 100, hourlyCostUsd: 175, minutesSavedPerPr: 25 }]) {
          const reference = await call(row);
          const protectedResult = await call(filterSlyData({ ...row, ...extra }, allowedDownstreamSly(rule)));
          holdouts.push({ reference, protected: protectedResult, match: reference.ok && protectedResult.ok && JSON.stringify(reference.value) === JSON.stringify(protectedResult.value) });
        }
        return { endpoint: base + '/bridge/action-bridge.html', action: action.name, schema: action.inputSchema, baseline, trials, policy: rule, holdouts, withheldSyntheticFields: Object.keys(extra) };
      } finally { client.dispose(); }
    })()`,
    awaitPromise: true, returnByValue: true
  });
  assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
  const result = response.result.value;
  assert.ok(result.baseline.ok && result.holdouts.every(h => h.match));
  const evidence = { scope: 'Independent publicly exposed read-only Open Agentic Web action, invoked via the reference browser ActionBridgeClient. Synthetic inputs. Outbound field names are sender-observed.', recordedAt: new Date().toISOString(), ...result };
  await writeFile(new URL('../evidence/independent-agent-bridge-2026-12-23.json', import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify({ action: evidence.action, baseline: evidence.baseline, trials: evidence.trials.map(t => ({ keys:t.keys, ok:t.ok, matches:t.matches })), policy:evidence.policy, holdouts:evidence.holdouts }, null, 2));
} finally {
  await chrome.stop();
  await proxy.stop();
}
