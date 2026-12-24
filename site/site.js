import { deployment, isDeploymentOrigin } from './core/deployment.js';
import { auditPeer } from './core/audit.js';
import { demoProbeAudit } from './core/demo.js';
import { initTelemetry, recordTelemetry, resetTelemetry, playRecordedTrace } from './core/telemetry.js';
import { createPassport, verifyPassport, MAX_PASSPORT_BYTES } from './core/passport.js';
import { compareReports } from './core/drift.js';
import { mountRuntimeTrace } from './core/runtime-trace.js';

let latestReport = null;
let selectedFilter = 'all';
let allExpanded = false;
let selectedScenario = 'injection';
let currentPassport = null;
let baselinePassport = null;
export function getReport() { return latestReport ? structuredClone(latestReport) : null; }

const $ = id => document.getElementById(id);
const eventIcons = { consent: '↗', allow: '✓', read: '▤', inspect: '✓', demo: '▶', error: '!', blocked: '×', warning: '!' };

function event(message, type = 'read', hop, details) {
  recordTelemetry(message, type, hop, details);
  const row = document.createElement('li');
  row.dataset.type = type;
  const icon = document.createElement('span');
  icon.className = 'trace-icon';
  icon.textContent = eventIcons[type] ?? '•';
  icon.setAttribute('aria-hidden', 'true');
  const copy = document.createElement('div');
  copy.className = 'trace-copy';
  copy.textContent = message;
  const time = document.createElement('time');
  const now = new Date();
  time.dateTime = now.toISOString();
  time.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  copy.append(time);
  row.append(icon, copy);
  $('trace-list').append(row);
}

function status(message, state = 'idle') {
  const line = $('status');
  const dot = document.createElement('span');
  dot.className = 'status-dot';
  line.replaceChildren(dot, document.createTextNode(message));
  line.dataset.state = state;
  $('trace-state').dataset.state = state;
  $('trace-state').textContent = ({ idle: 'Idle', running: 'Running', done: 'Complete', error: 'Stopped' })[state];
}

function emptyFindings(title, message) {
  const container = $('findings-list');
  container.className = 'empty';
  const icon = document.createElement('span');
  icon.className = 'empty-icon';
  icon.textContent = '◈';
  icon.setAttribute('aria-hidden', 'true');
  const heading = document.createElement('strong');
  heading.textContent = title;
  const description = document.createElement('span');
  description.textContent = message;
  container.replaceChildren(icon, heading, description);
}

function setFilter(value) {
  selectedFilter = value;
  allExpanded = false;
  $('expand').textContent = 'Expand all';
  for (const button of document.querySelectorAll('[data-filter]')) {
    const active = button.dataset.filter === value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  if (latestReport) renderFindings();
}

function renderFindings() {
  if (!latestReport) return;
  const visible = latestReport.findings.filter(item => selectedFilter === 'all' || item.status === selectedFilter);
  const container = $('findings-list');
  $('expand').disabled = visible.length === 0;
  $('finding-subtitle').textContent = `${visible.length} of ${latestReport.findings.length} checks shown`;
  if (!visible.length) {
    emptyFindings('No matching findings', 'Choose another filter to review the remaining checks.');
    return;
  }
  container.className = '';
  container.replaceChildren();
  const sorted = [...visible].sort((a, b) => Number(b.status === 'fail') - Number(a.status === 'fail'));
  for (const item of sorted) {
    const detail = document.createElement('details');
    detail.className = 'finding';
    detail.dataset.severity = item.status === 'pass' ? 'pass' : item.severity;
    detail.open = allExpanded;
    const summary = document.createElement('summary');
    const icon = document.createElement('span');
    icon.className = `finding-icon ${item.status}`;
    icon.textContent = item.status === 'pass' ? '✓' : '!';
    icon.setAttribute('aria-hidden', 'true');
    const title = document.createElement('strong');
    title.textContent = item.title;
    const result = document.createElement('span');
    result.className = `result ${item.status === 'pass' ? 'green' : 'red'}`;
    result.textContent = item.status === 'pass' ? 'PASS' : `${item.severity.toUpperCase()} · FLAGGED`;
    summary.append(icon, title, result);
    detail.append(summary);
    for (const issue of item.issues) {
      const p = document.createElement('p');
      p.textContent = issue;
      detail.append(p);
    }
    const fix = document.createElement('pre');
    fix.className = 'fix';
    fix.textContent = item.status === 'fail' ? `Suggested fix: ${item.fix}` : item.fix;
    detail.append(fix);
    container.append(detail);
  }
}

function renderDrift() {
  $('passport-compare-link').textContent = baselinePassport ? 'View drift comparison' : 'Verify a passport';
  $('drift-evidence').hidden = true;
  $('drift-badge').className = 'pill neutral';
  $('drift-badge').textContent = 'Awaiting audit';
  if (!baselinePassport || !latestReport) {
    $('drift-status').textContent = 'Run another inspection to compare with this saved passport.';
    return;
  }
  try {
    const comparison = compareReports(baselinePassport.report, latestReport);
    const { files, findings, probes } = comparison;
    const changedFiles = files.filter(file => file.state !== 'unchanged');
    const changed = changedFiles.length || findings.length || probes.length
      || comparison.beforeScore !== comparison.afterScore || comparison.beforeVerdict !== comparison.afterVerdict
      || comparison.beforeScenario !== comparison.afterScenario;
    $('drift-badge').textContent = changed ? 'Changes detected' : !comparison.demo && !comparison.fileComparable ? 'Incomplete file evidence' : 'No differences found';
    $('drift-badge').className = 'pill ' + (changed ? 'review' : 'neutral');
    $('drift-status').textContent = comparison.demo
      ? 'Synthetic fixture comparison: ' + (comparison.beforeScenario ?? 'unknown') + ' to ' + (comparison.afterScenario ?? 'unknown') + '. No remote files were tested.'
      : changedFiles.length + ' changed, added or removed files out of ' + files.length + ' compared. Changes may affect security.';
    $('drift-score').textContent = comparison.beforeScore + ' / 100 \u2192 ' + comparison.afterScore + ' / 100';
    $('drift-verdict').textContent = comparison.beforeVerdict.toUpperCase() + ' \u2192 ' + comparison.afterVerdict.toUpperCase();
    function populate(id, entries, emptyMessage) {
      const list = $(id);
      list.replaceChildren();
      for (const entry of entries.length ? entries : [{ text: emptyMessage }]) {
        const row = document.createElement('li');
        row.textContent = entry.text;
        if (entry.state) row.dataset.state = entry.state;
        list.append(row);
      }
    }
    populate('drift-files', changedFiles.map(file => ({
      state: file.state,
      text: file.state.toUpperCase() + ' | ' + file.role + ' | ' + file.url
        + (file.before ? ' | Before: ' + file.before : '') + (file.after ? ' | After: ' + file.after : '')
    })), comparison.fileComparable ? 'All recorded file hashes match.' : 'No comparable remote file hashes.');
    populate('drift-findings', findings.map(finding => ({
      state: finding.state, text: finding.state.toUpperCase() + ' | ' + finding.title
        + ' | ' + (finding.before ?? 'absent') + ' \u2192 ' + (finding.after ?? 'absent')
    })), 'No check differences found.');
    populate('drift-probes', probes.map(probe => ({
      text: probe.label + ': ' + String(probe.before ?? 'unavailable') + ' \u2192 ' + String(probe.after ?? 'unavailable')
    })), comparison.probeComparable ? 'No differences in compared probe metrics.' : 'Comparable probe results unavailable.');
    $('drift-evidence').hidden = false;
  } catch (error) {
    $('drift-badge').textContent = 'Different or invalid network';
    $('drift-status').textContent = error.message;
  }
}

function showReport(report) {
  latestReport = report;
  renderDrift();
  $('results').classList.add('has-report');
  $('replay-badge').hidden = report.source !== 'local-demo';
  $('report-peer').textContent = report.peerUrl;
  $('verdict').textContent = report.verdict.toUpperCase();
  $('verdict').className = `pill ${report.verdict}`;
  const passed = report.findings.filter(item => item.status === 'pass').length;
  const flagged = report.findings.length - passed;
  $('score').textContent = report.score;
  $('score-ring').style.setProperty('--progress', `${report.score * 3.6}deg`);
  $('score-fill').style.width = `${report.score}%`;
  $('score-fill').dataset.verdict = report.verdict;
  $('score-detail').textContent = `${passed} of ${report.findings.length} passed`;
  $('passed').textContent = passed;
  $('failed').textContent = flagged;
  $('file-count').textContent = report.files.length;
  $('count-all').textContent = report.findings.length;
  $('count-fail').textContent = flagged;
  $('count-pass').textContent = passed;
  $('reset').disabled = false;
  setFilter('all');
  if (report.probes) {
    const probes = report.probes;
    $('probe-status').textContent = probes.canary.leaks ? 'Canary exposed' : probes.canary.status === 'not-exercised' ? 'No outbound edges' : 'Completed';
    $('probe-status').className = `pill ${probes.canary.leaks ? 'fail' : 'neutral'}`;
    $('probe-canary').textContent = `${probes.canary.leaks} exposed / ${probes.canary.testedEdges} edges`;
    $('probe-canary').className = probes.canary.leaks ? 'red' : '';
    $('probe-injection').textContent = probes.injection.status === 'blocked-by-probe' ? 'Blocked by probe' : probes.injection.status;
    $('probe-budget').textContent = `${probes.calls} / ${probes.limit}${probes.budgetStopped ? ' · stopped' : ''}`;
    $('probe-cycles').textContent = String(probes.cycles);
    for (const step of probes.trace) event(step.message, step.type, step.type === 'blocked' ? 'blocked-local' : 'idle', step);
    const exposure = probes.trace.find(step => step.reason === 'canary');
    event(exposure ? `Probe complete: ${probes.canary.leaks} synthetic canary exposure(s) detected` : 'Scripted probes complete', 'inspect', 'idle');
  }
  createPassport(report).then(passport => {
    const hash = passport.sha256;
    if (latestReport !== report) return;
    currentPassport = passport;
    $('passport-download').disabled = false;
    $('passport-hash').textContent = hash;
    $('passport-copy').title = `Copy SHA-256 digest: ${hash}`;
    $('passport-copy').disabled = false;
    $('passport-note').textContent = report.source === 'local-demo' ? 'Local fixture report digest.' : 'Report digest includes audited file hashes.';
  }).catch(() => {
    if (latestReport === report) $('passport-note').textContent = 'SHA-256 unavailable in this browser context.';
  });
}

function clearReport(peerUrl = '') {
  $('results').classList.remove('has-report');
  latestReport = null;
  renderDrift();
  currentPassport = null;
  $('passport-download').disabled = true;
  $('passport-hash').textContent = 'Awaiting report';
  $('passport-copy').disabled = true;
  $('passport-copy').title = 'Copy SHA-256 report digest';
  $('copy-label').textContent = 'Copy';
  $('passport-note').textContent = 'Computed from the inspection report.';
  $('replay-badge').hidden = true;
  setFilter('all');
  $('expand').disabled = true;
  $('reset').disabled = !peerUrl;
  $('report-peer').textContent = peerUrl || 'Replay a demo to follow each request.';
  $('verdict').textContent = peerUrl ? 'Inspecting' : 'Awaiting scan';
  $('verdict').className = 'pill neutral';
  for (const id of ['score', 'passed', 'failed', 'file-count']) $(id).textContent = '—';
  for (const id of ['count-all', 'count-fail', 'count-pass']) $(id).textContent = '0';
  $('score-ring').style.setProperty('--progress', '0deg');
  $('score-fill').style.width = '0%';
  delete $('score-fill').dataset.verdict;
  $('score-detail').textContent = 'Awaiting results';
  $('probe-status').textContent = 'Awaiting inspection';
  $('probe-status').className = 'pill neutral';
  for (const id of ['probe-canary', 'probe-injection', 'probe-budget', 'probe-cycles']) $(id).textContent = '—';
  $('probe-canary').className = '';
  $('finding-subtitle').textContent = 'Review the outcome of each check.';
  emptyFindings(peerUrl ? 'Inspection in progress' : 'No inspection results yet', peerUrl ? 'Waiting for inspection results.' : 'Run an audit or replay the local demo to explore findings.');
}

function consent(origin, role) {
  const dialog = $('consent');
  $('consent-origin').textContent = origin;
  $('consent-purpose').textContent = `Purpose: inspect the public ${role} file. No credentials will be included.`;
  dialog.returnValue = 'deny';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'allow'), { once: true });
    dialog.showModal();
  });
}

export async function runAudit(peerUrl) {
  if ($('run').disabled) return { ok: false, reason: 'Another audit is running.' };
  $('run').disabled = true;
  $('demo').disabled = true;
  for (const button of document.querySelectorAll('[data-preset]')) button.disabled = true;
  $('run-label').textContent = 'Inspecting…';
  $('trace-list').replaceChildren();
  resetTelemetry('live');
  clearReport(peerUrl);
  $('reset').disabled = true;
  status('Inspecting public files…', 'running');
  try {
    const report = await auditPeer(peerUrl, { consent, onEvent: entry => event(entry.message, entry.type) });
    showReport(report);
    status('Inspection complete.', 'done');
    return { ok: true, report };
  } catch (error) {
    status(error.message, 'error');
    $('verdict').textContent = 'Stopped';
    emptyFindings('Audit stopped', 'No report was produced. Review the activity log for details.');
    const denied = error.message.startsWith('Origin denied:');
    event(`Audit stopped: ${error.message}`, denied ? 'blocked' : 'error', denied ? 'blocked-outbound' : 'idle');
    return { ok: false, reason: error.message };
  } finally {
    $('run').disabled = false;
    $('demo').disabled = false;
    for (const button of document.querySelectorAll('[data-preset]')) button.disabled = false;
    $('reset').disabled = false;
    $('run-label').textContent = 'Inspect Peer';
  }
}

async function replayDemo() {
  if ($('run').disabled) return;
  $('run').disabled = true;
  $('demo').disabled = true;
  for (const button of document.querySelectorAll('[data-preset]')) button.disabled = true;
  $('demo-label').textContent = 'Replaying demo…';
  $('trace-list').replaceChildren();
  resetTelemetry('demo');
  clearReport('Local demo fixture');
  $('reset').disabled = true;
  $('replay-badge').hidden = false;
  status('Replaying local fixture. No key required.', 'running');
  $('advanced-audit').open = true;
  $('results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  const pause = () => new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260));
  try {
    event('Loaded local demo network (synthetic fixture)', 'demo');
    await pause();
    event('Consent boundary simulated locally; no peer contact', 'consent');
    await pause();
    event('Inspecting the local fixture with deterministic rules', 'read', 'outbound');
    await pause();
    const report = await demoProbeAudit(selectedScenario);
    await pause();
    showReport(report);
    status('Replay complete. No API key or external requests used.', 'done');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) playRecordedTrace(true);
  } catch (error) {
    status(error.message, 'error');
    $('verdict').textContent = 'Stopped';
    emptyFindings('Replay stopped', 'The local fixture could not be inspected.');
    event(`Replay stopped: ${error.message}`, 'error');
  } finally {
    $('run').disabled = false;
    $('demo').disabled = false;
    for (const button of document.querySelectorAll('[data-preset]')) button.disabled = false;
    $('reset').disabled = false;
    $('demo-label').textContent = 'Replay Demo (No Key)';
  }
}

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').setAttribute('aria-pressed', String(dark));
  $('theme-icon').textContent = dark ? '☀' : '☾';
  $('theme-label').textContent = dark ? 'Light appearance' : 'Dark appearance';
  try { localStorage.setItem('peerproof-appearance', dark ? 'dark' : 'light'); } catch { /* storage unavailable */ }
}

function initSectionNavigation() {
  function revealAudit() {
    const target = document.getElementById(location.hash.slice(1));
    const audit = $('advanced-audit');
    if (target && audit.contains(target)) {
      audit.open = true;
      target.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', revealAudit);
  if (location.hash) revealAudit();
  const links = [...document.querySelectorAll('.nav-link')];
  const sections = links.map(link => document.querySelector(link.hash));
  let pending = false;
  function update() {
    pending = false;
    let activeIndex = 0;
    const offset = document.querySelector('.sidebar').getBoundingClientRect().height + 55;
    sections.forEach((section, index) => { if (section.getBoundingClientRect().top <= offset) activeIndex = index; });
    links.forEach((link, index) => {
      link.classList.toggle('active', index === activeIndex);
      if (index === activeIndex) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('scroll', () => {
    if (!pending) { pending = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('section-arrive'); observer.unobserve(entry.target);
      }
    }, { threshold: .1 });
    for (const section of document.querySelectorAll('.recorder, .evidence-heading, .verdict-panel, .probe-panel, .assistant>.section-top, .assistant-trace')) observer.observe(section);
  }
}

if (typeof document !== 'undefined') {
  if (isDeploymentOrigin(location, deployment.peerOrigin)) {
    $('partner-lab-link').href = new URL(deployment.partnerPath, deployment.partnerOrigin).href;
    $('partner-lab-link').hidden = false;
  }
  initTelemetry();
  initSectionNavigation();
  try { setTheme(localStorage.getItem('peerproof-appearance') !== 'light'); } catch { setTheme(true); }
  $('theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme !== 'dark'));
  for (const button of document.querySelectorAll('[data-filter]')) button.addEventListener('click', () => setFilter(button.dataset.filter));
  $('expand').addEventListener('click', () => {
    const details = [...document.querySelectorAll('.finding')];
    allExpanded = !details.every(detail => detail.open);
    for (const detail of details) detail.open = allExpanded;
    $('expand').textContent = allExpanded ? 'Collapse all' : 'Expand all';
  });
  $('reset').addEventListener('click', () => {
    clearReport();
    resetTelemetry();
    $('trace-list').replaceChildren();
    const row = document.createElement('li');
    row.className = 'muted';
    row.textContent = 'Waiting for an audit.';
    $('trace-list').append(row);
    status('Consent is required before contacting any peer origin.');
    $('peer-url').focus();
  });
  $('audit-form').addEventListener('submit', async event => {
    event.preventDefault();
    await runAudit($('peer-url').value);
    $('advanced-audit').open = true;
    $('results').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
  });
  $('demo').addEventListener('click', replayDemo);
  document.querySelector('.inline-demo').addEventListener('click', replayDemo);
  for (const button of document.querySelectorAll('[data-preset]')) {
    button.addEventListener('click', () => {
      if ($('run').disabled) return;
      selectedScenario = button.dataset.preset;
      for (const item of document.querySelectorAll('[data-preset]')) item.setAttribute('aria-pressed', String(item === button));
      replayDemo();
    });
  }
  $('passport-copy').addEventListener('click', async () => {
    if (!currentPassport) return;
    const passportHash = currentPassport.sha256;
    try {
      await navigator.clipboard.writeText(passportHash);
      $('copy-label').textContent = 'Copied';
    } catch {
      $('passport-note').textContent = passportHash;
    }
  });
  $('passport-download').addEventListener('click', () => {
    if (!currentPassport) return;
    const blob = new Blob([JSON.stringify(currentPassport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'peerproof-passport.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  for (const id of ['passport-file', 'passport-expected']) {
    $(id).addEventListener('input', () => {
      baselinePassport = null;
      renderDrift();
      $('passport-evidence').hidden = true;
      $('passport-verify-status').textContent = 'Verify the selected passport to check its integrity.';
      delete $('passport-verify-status').dataset.state;
    });
  }
  $('passport-verify-form').addEventListener('submit', async event => {
    event.preventDefault();
    const file = $('passport-file').files[0];
    const expected = $('passport-expected').value;
    const resultStatus = $('passport-verify-status');
    baselinePassport = null;
    renderDrift();
    $('passport-evidence').hidden = true;
    $('passport-verify').disabled = true;
    $('passport-file').disabled = true;
    $('passport-expected').disabled = true;
    resultStatus.textContent = 'Checking digest...';
    delete resultStatus.dataset.state;
    try {
      if (!file || file.size > MAX_PASSPORT_BYTES) throw new Error('Choose a passport under 4 MiB.');
      const result = await verifyPassport(await file.text(), expected);
      const { report } = result;
      baselinePassport = result;
      $('drift-rescan').textContent = report.source === 'local-demo' ? 'Choose another demo' : 'Re-inspect network';
      renderDrift();
      resultStatus.textContent = result.expectedMatched
        ? 'Integrity verified. Matches the supplied trusted digest.'
        : 'Integrity verified against the embedded digest. Supply a trusted digest to detect a replaced report.';
      resultStatus.dataset.state = 'pass';
      $('passport-verified-peer').textContent = report.peerUrl;
      $('passport-verified-summary').textContent = [
        report.source === 'local-demo' ? 'Local synthetic demo' : 'Public-file inspection',
        'Recorded score ' + report.score + '/100',
        report.verdict.toUpperCase(),
        report.findings.length + ' checks',
        report.files.length + ' files'
      ].join(' \u00b7 ');
      $('passport-verified-hash').textContent = result.sha256;
      const files = $('passport-verified-files');
      files.replaceChildren();
      for (const file of report.files) {
        const row = document.createElement('li');
        row.textContent = file.role + ' - ' + file.url + ' - SHA-256 ' + file.sha256;
        files.append(row);
      }
      if (!report.files.length) {
        const row = document.createElement('li');
        row.textContent = 'No remote file hashes recorded.';
        files.append(row);
      }
      $('passport-evidence').hidden = false;
    } catch (error) {
      resultStatus.textContent = error.message;
      resultStatus.dataset.state = 'fail';
    } finally {
      $('passport-verify').disabled = false;
      $('passport-file').disabled = false;
      $('passport-expected').disabled = false;
    }
  });
  $('drift-clear').addEventListener('click', () => {
    baselinePassport = null;
    renderDrift();
    $('passport-evidence').hidden = true;
    $('passport-verify-form').reset();
    $('passport-verify-status').textContent = 'Baseline cleared. Select another passport to compare.';
    delete $('passport-verify-status').dataset.state;
  });
  $('drift-rescan').addEventListener('click', () => {
    if (!baselinePassport || $('run').disabled) return;
    const report = baselinePassport.report;
    if (report.source === 'local-demo') {
      $('advanced-audit').open = true;
      document.querySelector('.preset-row').scrollIntoView({ block: 'center' });
      document.querySelector('[data-preset]').focus({ preventScroll: true });
      return;
    }
    $('peer-url').value = report.peerUrl;
    $('advanced-audit').open = true;
    $('audit-form').scrollIntoView({ block: 'center' });
    $('peer-url').focus({ preventScroll: true });
    $('audit-form').requestSubmit();
  });
  import('./runtime/index.js')
    .then(({ boot }) => boot('#agent-app', { originUrl: new URL('./', import.meta.url).href, sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href }))
    .then(({ engine, trace }) => {
      const knownNames = engine.top.network.config.tools.map(tool => tool.name);
      mountRuntimeTrace(trace, knownNames);
      $('assistant-status').textContent = 'Ready. Add your key in AI model settings to chat.';
    })
    .catch(error => {
      $('assistant-status').textContent = 'Assistant unavailable. You can still run inspections.';
      console.error(error);
    });
}
