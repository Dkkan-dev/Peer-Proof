import test from 'node:test';
import assert from 'node:assert/strict';
import { inspectPeer } from '../site/core/inspect.js';
import { auditPeer } from '../site/core/audit.js';
import { demoAudit, demoProbeAudit } from '../site/core/demo.js';
import { probeNetwork } from '../site/core/probes.js';
import { reportDigest } from '../site/core/telemetry.js';

const manifest = { networks: [{ name: 'transit', front_man: 'front', hocon: './transit.network.json' }], llm_router: { base_url: 'https://router.example/v1' } };
const network = { max_steps: 8, tools: [{ name: 'front', instructions: 'Give transit information.', function: { description: 'Transit help' }, tools: [] }] };
const links = { version: 1, networks: { transit: {} } };

test('a clean minimal network passes all thirteen checks', () => {
  const report = inspectPeer({ manifest, network, links, name: 'transit' });
  assert.equal(report.score, 100);
  assert.equal(report.verdict, 'pass');
  assert.equal(report.findings.length, 13);
});

test('unrestricted private context sharing is flagged', () => {
  const leaky = structuredClone(network);
  leaky.tools[0].allow = { sly_data: true };
  const report = inspectPeer({ manifest, network: leaky, links, name: 'transit' });
  assert.equal(report.verdict, 'fail');
  assert.equal(report.findings.find(item => item.id === 'private-context').status, 'fail');
});

test('demo exposes cycles, unresolved tools, injection and hidden characters', () => {
  const report = demoAudit();
  assert.equal(report.verdict, 'fail');
  assert.deepEqual(report.findings.filter(item => item.status === 'fail').map(item => item.id), ['references', 'cycles', 'injection', 'unicode']);
});

test('preset reports are deterministic and their digests bind the findings', async () => {
  const clean = demoAudit('clean');
  const canary = demoAudit('canary');
  assert.equal(clean.verdict, 'pass');
  assert.equal(canary.verdict, 'fail');
  assert.deepEqual(canary.findings.filter(item => item.status === 'fail').map(item => item.id), ['private-context']);
  const hash = await reportDigest(clean);
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(await reportDigest(demoAudit('clean')), hash);
  assert.notEqual(await reportDigest(canary), hash);
});

test('scripted probes capture entered frames, detect canary exposure and refuse the checkout proposal', async () => {
  const clean = await demoProbeAudit('clean');
  assert.equal(clean.probes.canary.status, 'pass');
  const leaky = await demoProbeAudit('canary');
  assert.equal(leaky.probes.canary.status, 'fail');
  assert.equal(leaky.probes.canary.leaks, 1);
  const blocked = leaky.probes.trace.find(step => step.reason === 'canary');
  assert.deepEqual(blocked.stack, ['concierge', 'checkout']);
  assert.ok(!JSON.stringify(leaky.probes).includes('peerproof-synthetic-private-canary'));
  assert.equal(leaky.probes.injection.status, 'blocked-by-probe');
  assert.ok(leaky.probes.trace.some(step => step.reason === 'unapproved-action'));
  const injection = await demoProbeAudit('injection');
  assert.equal(injection.probes.cycles, 1);
  assert.deepEqual(injection.probes.trace.find(step => step.reason === 'cycle').stack, ['concierge', 'checkout', 'concierge']);
});

test('scripted traversal stops within the declared call budget', () => {
  const constrained = structuredClone(network);
  constrained.max_steps = 1;
  constrained.tools[0].tools = ['next'];
  constrained.tools.push({ name: 'next', tools: [] });
  const probe = probeNetwork({ manifest, network: constrained, name: 'transit' });
  assert.equal(probe.calls, 1);
  assert.equal(probe.budgetStopped, true);
  assert.ok(probe.trace.some(step => step.reason === 'budget'));
});

test('audit requires exact name and reads only approved public files', async () => {
  const calls = [];
  const approvals = [];
  const files = { '/agents/agent-manifest.json': manifest, '/agents/transit.network.json': network, '/agents/links.json': links };
  const report = await auditPeer('https://example.com/agents/transit', {
    consent: async origin => { approvals.push(origin); return true; },
    fetchImpl: async url => { calls.push(url); return Response.json(files[new URL(url).pathname]); }
  });
  assert.equal(report.score, 100);
  assert.equal(report.files.length, 3);
  assert.equal(approvals.length, 1);
  assert.equal(calls.length, 3);
  await assert.rejects(auditPeer('https://example.com/agents/missing', { consent: async () => true, fetchImpl: () => Response.json(manifest) }), /exactly one network/);
});

test('an external network definition requires a second consent before contact', async () => {
  const externalManifest = structuredClone(manifest);
  externalManifest.networks[0].hocon = 'https://other.example/transit.network.json';
  const calls = [];
  await assert.rejects(auditPeer('https://example.com/agents/transit', {
    consent: async origin => origin === 'https://example.com',
    fetchImpl: async url => { calls.push(url); return Response.json(externalManifest); }
  }), /Origin denied/);
  assert.equal(calls.length, 1);
});
