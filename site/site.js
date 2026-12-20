import { auditPeer } from './core/audit.js';
import { demoAudit } from './core/demo.js';

let latestReport = null;
let selectedFilter = 'all';
let allExpanded = false;
export function getReport() { return latestReport ? structuredClone(latestReport) : null; }

const $ = id => document.getElementById(id);
const eventIcons = { consent: '↗', allow: '✓', read: '▤', inspect: '✓', demo: '▶', error: '!' };

function event(message, type = 'read') {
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
    const fix = document.createElement('p');
    fix.className = 'fix';
    fix.textContent = item.status === 'fail' ? `Suggested fix: ${item.fix}` : item.fix;
    detail.append(fix);
    container.append(detail);
  }
}

function showReport(report) {
  latestReport = report;
  $('replay-badge').hidden = report.source !== 'local-demo';
  $('report-peer').textContent = report.peerUrl;
  $('verdict').textContent = report.verdict.toUpperCase();
  $('verdict').className = `pill ${report.verdict}`;
  const passed = report.findings.filter(item => item.status === 'pass').length;
  const flagged = report.findings.length - passed;
  $('score').textContent = report.score;
  $('score-ring').style.setProperty('--progress', `${report.score * 3.6}deg`);
  $('score-detail').textContent = `${passed} of ${report.findings.length} passed`;
  $('passed').textContent = passed;
  $('failed').textContent = flagged;
  $('file-count').textContent = report.files.length;
  $('count-all').textContent = report.findings.length;
  $('count-fail').textContent = flagged;
  $('count-pass').textContent = passed;
  $('reset').disabled = false;
  setFilter('all');
}

function clearReport(peerUrl = '') {
  latestReport = null;
  $('replay-badge').hidden = true;
  setFilter('all');
  $('expand').disabled = true;
  $('reset').disabled = !peerUrl;
  $('report-peer').textContent = peerUrl || 'No audit selected';
  $('verdict').textContent = peerUrl ? 'Inspecting' : 'Awaiting scan';
  $('verdict').className = 'pill neutral';
  for (const id of ['score', 'passed', 'failed', 'file-count']) $(id).textContent = '—';
  for (const id of ['count-all', 'count-fail', 'count-pass']) $(id).textContent = '0';
  $('score-ring').style.setProperty('--progress', '0deg');
  $('score-detail').textContent = 'Awaiting results';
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
  $('run-label').textContent = 'Inspecting…';
  $('trace-list').replaceChildren();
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
    event(`Audit stopped: ${error.message}`, 'error');
    return { ok: false, reason: error.message };
  } finally {
    $('run').disabled = false;
    $('demo').disabled = false;
    $('reset').disabled = false;
    $('run-label').textContent = 'Run inspection';
  }
}

async function replayDemo() {
  if ($('run').disabled) return;
  $('run').disabled = true;
  $('demo').disabled = true;
  $('demo-label').textContent = 'Replaying demo…';
  $('trace-list').replaceChildren();
  clearReport('Local demo fixture');
  $('reset').disabled = true;
  $('replay-badge').hidden = false;
  status('Replaying local fixture. No key required.', 'running');
  const pause = () => new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260));
  try {
    event('Loaded local demo network (synthetic fixture)', 'demo');
    await pause();
    event('Inspecting the fixture with deterministic rules', 'read');
    await pause();
    const report = demoAudit();
    showReport(report);
    event(`Completed ${report.findings.length} static checks`, 'inspect');
    status('Replay complete. No API key or network requests used.', 'done');
  } catch (error) {
    status(error.message, 'error');
    $('verdict').textContent = 'Stopped';
    emptyFindings('Replay stopped', 'The local fixture could not be inspected.');
    event(`Replay stopped: ${error.message}`, 'error');
  } finally {
    $('run').disabled = false;
    $('demo').disabled = false;
    $('reset').disabled = false;
    $('demo-label').textContent = 'Replay Demo (No Key)';
  }
}

function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('theme').setAttribute('aria-pressed', String(dark));
  $('theme-icon').textContent = dark ? '☀' : '☾';
  $('theme-label').textContent = dark ? 'Light appearance' : 'Dark appearance';
  try { localStorage.setItem('peerproof-theme', dark ? 'dark' : 'light'); } catch { /* storage unavailable */ }
}

if (typeof document !== 'undefined') {
  try { setTheme(localStorage.getItem('peerproof-theme') === 'dark'); } catch { setTheme(false); }
  $('theme').addEventListener('click', () => setTheme(document.documentElement.dataset.theme !== 'dark'));
  for (const link of document.querySelectorAll('.nav-link')) {
    link.addEventListener('click', () => {
      for (const item of document.querySelectorAll('.nav-link')) item.classList.toggle('active', item === link);
    });
  }
  for (const button of document.querySelectorAll('[data-filter]')) button.addEventListener('click', () => setFilter(button.dataset.filter));
  $('expand').addEventListener('click', () => {
    const details = [...document.querySelectorAll('.finding')];
    allExpanded = !details.every(detail => detail.open);
    for (const detail of details) detail.open = allExpanded;
    $('expand').textContent = allExpanded ? 'Collapse all' : 'Expand all';
  });
  $('reset').addEventListener('click', () => {
    clearReport();
    $('trace-list').replaceChildren();
    const row = document.createElement('li');
    row.className = 'muted';
    row.textContent = 'Waiting for an audit.';
    $('trace-list').append(row);
    status('Consent is required before contacting any peer origin.');
    $('peer-url').focus();
  });
  $('audit-form').addEventListener('submit', async event => { event.preventDefault(); await runAudit($('peer-url').value); });
  $('demo').addEventListener('click', replayDemo);
  import('./runtime/index.js')
    .then(({ boot }) => boot('#agent-app', { originUrl: new URL('./', import.meta.url).href, sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href }))
    .then(() => { $('assistant-status').textContent = 'Ready. Add your key in AI model settings to chat.'; })
    .catch(error => {
      $('assistant-status').textContent = 'Assistant unavailable. You can still run inspections.';
      console.error(error);
    });
}
