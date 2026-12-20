import { auditPeer } from './core/audit.js';
import { demoAudit } from './core/demo.js';

let latestReport = null;
export function getReport() { return latestReport ? structuredClone(latestReport) : null; }

const $ = id => document.getElementById(id);
function event(message) {
  const row = document.createElement('li');
  row.textContent = message;
  $('trace-list').append(row);
}
function showReport(report) {
  latestReport = report;
  $('report-peer').textContent = report.peerUrl;
  $('verdict').textContent = report.verdict.toUpperCase();
  $('verdict').className = `pill ${report.verdict}`;
  $('score').textContent = report.score;
  $('passed').textContent = report.findings.filter(item => item.status === 'pass').length;
  $('failed').textContent = report.findings.filter(item => item.status === 'fail').length;
  const container = $('findings-list');
  container.className = '';
  container.replaceChildren();
  const sorted = [...report.findings].sort((a, b) => Number(b.status === 'fail') - Number(a.status === 'fail'));
  for (const item of sorted) {
    const detail = document.createElement('details');
    detail.className = 'finding';
    const summary = document.createElement('summary');
    const title = document.createElement('strong');
    title.textContent = item.title;
    const result = document.createElement('span');
    result.className = `result ${item.status === 'pass' ? 'green' : 'red'}`;
    result.textContent = item.status === 'pass' ? 'PASS' : `${item.severity.toUpperCase()} · FLAGGED`;
    summary.append(title, result);
    detail.append(summary);
    for (const issue of item.issues) {
      const p = document.createElement('p'); p.textContent = issue; detail.append(p);
    }
    const fix = document.createElement('p'); fix.textContent = item.fix; detail.append(fix);
    container.append(detail);
  }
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
  $('trace-list').replaceChildren();
  latestReport = null;
  $('report-peer').textContent = peerUrl;
  $('verdict').textContent = 'Inspecting';
  $('verdict').className = 'pill neutral';
  for (const id of ['score', 'passed', 'failed']) $(id).textContent = '—';
  $('findings-list').className = 'empty';
  $('findings-list').textContent = 'Waiting for inspection results.';
  $('status').textContent = 'Inspecting public files…';
  try {
    const report = await auditPeer(peerUrl, { consent, onEvent: entry => event(entry.message) });
    showReport(report);
    $('status').textContent = 'Inspection complete.';
    return { ok: true, report };
  } catch (error) {
    $('status').textContent = error.message;
    $('verdict').textContent = 'Stopped';
    $('findings-list').textContent = 'No report was produced. Review the activity log for details.';
    event(`Audit stopped: ${error.message}`);
    return { ok: false, reason: error.message };
  } finally {
    $('run').disabled = false;
    $('demo').disabled = false;
  }
}

if (typeof document !== 'undefined') {
  $('audit-form').addEventListener('submit', async event => { event.preventDefault(); await runAudit($('peer-url').value); });
  $('demo').addEventListener('click', () => {
    $('trace-list').replaceChildren();
    event('Loaded local demo network (synthetic fixture)');
    const report = demoAudit();
    showReport(report);
    event(`Completed ${report.findings.length} static checks`);
    $('status').textContent = 'Demo inspection complete. No network requests made.';
  });
  import('./runtime/index.js')
    .then(({ boot }) => boot('#agent-app', { originUrl: new URL('./', import.meta.url).href, sandboxWorkerUrl: new URL('./runtime/sandbox-worker.js', import.meta.url).href }))
    .then(() => { $('assistant-status').textContent = 'Ready. Add your key in AI model settings to chat.'; })
    .catch(error => {
      $('assistant-status').textContent = 'Assistant unavailable. You can still run inspections.';
      console.error(error);
    });
}
