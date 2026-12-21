import test from 'node:test';
import assert from 'node:assert/strict';
import { demoProbeAudit } from '../site/core/demo.js';
import { compareReports } from '../site/core/drift.js';

test('demo baseline detects check regressions and private canary exposure', async () => {
  const clean = await demoProbeAudit('clean');
  const canary = await demoProbeAudit('canary');
  const result = compareReports(clean, canary);
  assert.equal(result.demo, true);
  assert.equal(result.fileComparable, false);
  assert.ok(result.findings.some(item => item.state === 'regression'));
  assert.ok(result.probes.some(item => item.label === 'Canary exposures' && item.after > item.before));
  assert.ok(result.afterScore < result.beforeScore);
  assert.ok(compareReports(canary, clean).findings.some(item => item.state === 'resolved'));
});

test('live file comparison detects changed bytes, added and removed files', async () => {
  const demo = await demoProbeAudit('clean');
  const manifest = { role: 'manifest', url: 'https://example.com/agent-manifest.json', sha256: 'a'.repeat(64) };
  const network = { role: 'network', url: 'https://example.com/network.json', sha256: 'b'.repeat(64) };
  const baseline = { ...demo, source: undefined, peerUrl: 'https://example.com/demo_checkout', files: [manifest, network] };
  const current = { ...baseline, files: [{ ...manifest, sha256: 'c'.repeat(64) }, { ...network, url: 'https://example.com/new-network.json' }] };
  const result = compareReports(baseline, current);
  assert.equal(result.fileComparable, true);
  assert.deepEqual(result.files.map(file => file.state), ['changed', 'removed', 'added']);
  assert.deepEqual(compareReports(baseline, baseline).files.map(file => file.state), ['unchanged', 'unchanged']);
});

test('reject different peer identity and demo/live comparisons', async () => {
  const report = await demoProbeAudit('clean');
  assert.throws(() => compareReports(report, {...report, peerUrl: 'https://other.example/demo_checkout'}), /same named network/);
  assert.throws(() => compareReports(report, {...report, source: undefined}), /same named network/);
});
