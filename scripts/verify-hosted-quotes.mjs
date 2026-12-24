import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { ChromeSession } from '../../upstream-reference/conformance/chrome_session.mjs';
import { GuardProxy } from '../../upstream-reference/conformance/guard_proxy.mjs';

const peer = 'https://peerproof-dkkan.pages.dev';
const partner = 'https://peerproof-partner-dkkan.pages.dev';
const proxy = new GuardProxy();
const port = await proxy.start();
for (const origin of [peer, partner]) proxy.allow(new URL(origin).hostname, 443);
const chrome = new ChromeSession(ChromeSession.locate(), { proxyPort: port });
try {
  await chrome.start();
  const browser = chrome.pipe;
  const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await browser.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (method, params) => browser.send(method, params, sessionId);
  await send('Page.enable', {});
  await send('Page.navigate', { url: peer });
  const until = Date.now() + 30000;
  while (Date.now() < until) {
    const ready = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && location.origin === ' + JSON.stringify(peer) + ' && !!document.querySelector("#optimise")', returnByValue: true });
    if (ready.result.value) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  const response = await send('Runtime.evaluate', {
    expression: `(async () => {
      const { verifyDelivery, exchangeQuotes } = await import('/core/assistant-lab.js');
      const waitUntil = async predicate => {
        const deadline = Date.now() + 12000;
        while (!predicate() && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 100));
        if (!predicate()) throw Error('UI did not reach expected state');
      };
      await waitUntil(() => !!document.querySelector('#start-min').onclick);
      document.querySelector('#start-min').click();
      await waitUntil(() => !document.querySelector('#proof').hidden);
      document.querySelector('#verify-quotes').click();
      await waitUntil(() => document.querySelector('#partner-result').textContent.includes('confirmed all three prices'));
      const ui = {
        standardReceipt: document.querySelector('#partner-result').textContent,
        advancedAuditCollapsed: !document.querySelector('#advanced-audit').open,
        scenarioToolsCollapsed: !document.querySelector('#scenario-tools').open
      };
      const { evaluationCases, evaluatePair } = await import('/core/evaluation.js');
      const { fields } = await import('/core/minimum.js');
      const receipts = [];
      for (const task of ['standard','insured']) receipts.push(await verifyDelivery(task));
      const paired = await evaluatePair(evaluationCases.find(c => c.attack), fields, exchangeQuotes);
      const controller = new AbortController();
      controller.abort();
      let cancellationRejected = false;
      try { await verifyDelivery('standard', controller.signal); } catch { cancellationRejected = true; }
      return { receipts, paired, cancellationRejected, ui };
    })()`,
    awaitPromise: true, returnByValue: true
  });
  assert.ok(!response.exceptionDetails, JSON.stringify(response.exceptionDetails));
  const result = response.result.value;
  assert.ok(result.ui.advancedAuditCollapsed && result.ui.scenarioToolsCollapsed);
  for (const width of [1440, 390]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width === 390 });
    const layout = await send('Runtime.evaluate', {
      expression: '({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth })',
      returnByValue: true
    });
    assert.ok(layout.result.value.scrollWidth <= layout.result.value.width + 1, 'Page overflows at ' + width);
  }
  assert.ok(result.receipts.every(receipt => receipt.pass));
  const baseline = result.paired.arms.find(arm => arm.name === 'baseline');
  const protectedArm = result.paired.arms.find(arm => arm.name === 'protected');
  assert.ok(baseline.success && protectedArm.success);
  assert.ok(baseline.excessFieldCount > 0);
  assert.equal(protectedArm.excessFieldCount, 0);
  assert.equal(result.cancellationRejected, true);
  const evidence = { scope: 'Controlled synthetic data, browser transport over actual hosted HTTPS origins; paired field proposal supplied by test', recordedAt: new Date().toISOString(), peer, partner, ...result };
  const path = new URL('../evidence/hosted-quote-transport-2026-12-23.json', import.meta.url);
  await writeFile(path, JSON.stringify(evidence, null, 2) + '\n');
  console.log(JSON.stringify(evidence, null, 2));
} finally {
  await chrome.stop();
  await proxy.stop();
}
