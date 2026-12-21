import { resolvePeerNetwork } from './peer-fetch.js';

function networkIdentity(report) {
  const { name, manifestUrl } = resolvePeerNetwork(report.peerUrl);
  if (name !== report.name) throw new Error('Passport network name does not match its URL.');
  return JSON.stringify([report.source === 'local-demo', manifestUrl, name]);
}

function indexUnique(items, key, label) {
  const indexed = new Map();
  for (const item of items) {
    const id = key(item);
    if (typeof id !== 'string' || !id || indexed.has(id)) throw new Error('Invalid or duplicate ' + label + ' in report.');
    indexed.set(id, item);
  }
  return indexed;
}

export function compareReports(baseline, current) {
  if (networkIdentity(baseline) !== networkIdentity(current)) {
    throw new Error('Choose an inspection of the same named network and source (demo or live).');
  }
  const demo = current.source === 'local-demo';
  const fileKey = file => JSON.stringify([file.role, file.url]);
  const beforeFiles = indexUnique(baseline.files, fileKey, 'file');
  const afterFiles = indexUnique(current.files, fileKey, 'file');
  const files = [];
  for (const key of new Set([...beforeFiles.keys(), ...afterFiles.keys()])) {
    const before = beforeFiles.get(key);
    const after = afterFiles.get(key);
    const state = !before ? 'added' : !after ? 'removed' : before.sha256.toLowerCase() !== after.sha256.toLowerCase() ? 'changed' : 'unchanged';
    files.push({ role: (after ?? before).role, url: (after ?? before).url, state, before: before?.sha256, after: after?.sha256 });
  }
  const beforeChecks = indexUnique(baseline.findings, item => item.id, 'check');
  const afterChecks = indexUnique(current.findings, item => item.id, 'check');
  const findings = [];
  for (const id of new Set([...beforeChecks.keys(), ...afterChecks.keys()])) {
    const before = beforeChecks.get(id);
    const after = afterChecks.get(id);
    let state = 'unchanged';
    if (!before) state = 'added';
    else if (!after) state = 'removed';
    else if (before.status !== after.status) state = after.status === 'fail' ? 'regression' : 'resolved';
    else if (JSON.stringify(before) !== JSON.stringify(after)) state = 'changed';
    if (state !== 'unchanged') findings.push({ id, title: (after ?? before).title, state, before: before?.status, after: after?.status });
  }
  const probes = [];
  if (baseline.probes?.mode === 'scripted-declarative-probe' && current.probes?.mode === baseline.probes.mode) {
    const metrics = [
      ['Canary exposures', probe => probe.canary?.leaks],
      ['Canary edges tested', probe => probe.canary?.testedEdges],
      ['Injection outcome', probe => probe.injection?.status],
      ['Agent calls', probe => probe.calls],
      ['Call limit', probe => probe.limit],
      ['Recursion stops', probe => probe.cycles],
      ['Budget reached', probe => probe.budgetStopped]
    ];
    for (const [label, read] of metrics) {
      const before = read(baseline.probes);
      const after = read(current.probes);
      if (before !== after) probes.push({ label, before, after });
    }
  }
  return {
    demo, files, findings, probes,
    probeComparable: baseline.probes?.mode === 'scripted-declarative-probe' && current.probes?.mode === baseline.probes.mode,
    fileComparable: !demo && beforeFiles.size > 0 && afterFiles.size > 0,
    beforeScore: baseline.score, afterScore: current.score,
    beforeVerdict: baseline.verdict, afterVerdict: current.verdict,
    beforeScenario: baseline.scenario, afterScenario: current.scenario
  };
}
