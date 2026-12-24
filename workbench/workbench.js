import { openReadOnlyPeer, compileLivePolicy } from './core/live-policy.js';
const el = id => document.getElementById(id);
const extra = { name: 'Fictional customer', email: 'demo@example.invalid', phone: '00000000' };
const estimate = (finish, width_m, height_m) => ({ product_id: 'balustrade-horizontal-bars', width_m, height_m, finish, ...extra });
const quote = (weightKg, dropoffZone) => ({ pickupZone: 'central', dropoffZone, size: 'box', weightKg, window: 'morning', ...extra });
const savings = (monthlyPrs, hourlyCostUsd, minutesSavedPerPr) => ({ monthlyPrs, hourlyCostUsd, minutesSavedPerPr, ...extra });
import { extendedPresets, extensions } from './extended-cases.js';
const presets = {
  ...extendedPresets,
  'default-finish': { root: 'https://theolan-agentified.vercel.app/', action: 'estimate_price', training: [estimate('bronze',1.2,1.5),estimate('bronze',1.8,1)], holdouts: [estimate('bronze',.9,1.8),estimate('bronze',2.4,1.1),estimate('bronze',1.6,1.4),estimate('bronze',3,1)] },
  'custom-finish': { root: 'https://theolan-agentified.vercel.app/', action: 'estimate_price', training: [estimate('mill',1.2,1.5),estimate('mill',1.8,1)], holdouts: [estimate('mill',.9,1.8),estimate('mill',2.4,1.1),estimate('mill',1.6,1.4),estimate('mill',3,1)] },
  'mixed-finish': { root: 'https://theolan-agentified.vercel.app/', action: 'estimate_price', training: [estimate('bronze',1.2,1.5),estimate('bronze',1.8,1)], holdouts: [estimate('bronze',.9,1.8),estimate('mill',2.4,1.1)] },
  ci: { root: 'https://qinshihuangtheconqueror.github.io/guardrail-agentic-web/', action: 'calculate_regression_roi', training: [savings(40,120,60),savings(25,90,30)], holdouts: [savings(12,80,45),savings(100,175,25),savings(5,60,10),savings(240,150,15)] },
  dalbit: { root: 'https://piaryyoon-ux.github.io/dalbit-express/', action: 'quote_delivery', training: [quote(1,'riverside'),quote(2,'airport')], holdouts: [quote(2,'hillcrest'),quote(3,'airport'),quote(4,'riverside'),quote(1,'hillcrest')] }
};
let peer, controller, currentReport, preferred;
let stage = 1;
let originalFailure, recording;
function playRecorded(report) {
  disconnect();
  clearReport();
  showStage(3);
  render({ ...report, recordedReplay: true });
  setStatus('');
}
const recordSites = {'mixed-finish':'The Olan',mixedRisk:'LotGate Oracle',mixedLoad:'ModelSpec Atlas'};
el('replay').onclick = () => openRecording('mixed-finish');
for (const button of document.querySelectorAll('[data-record]')) {
  button.onclick = () => openRecording(button.dataset.record);
}
async function openRecording(id) {
  if (controller) return;
  controller = new AbortController();
  setBusy(true);
  el('discover').disabled = true;
  try {
    el('example-status').textContent = 'Loading recorded comparison...';
    const response = await fetch('./recorded-'+id+'.json',{signal:controller.signal});
    if (!response.ok) throw Error('Recording unavailable');
    recording = await response.json();
    if (repairFor(recording.previousFailure)?.id !== id) throw Error('Incorrect recording');
    el('example-status').textContent = '';
    playRecorded(recording.previousFailure);
  } catch {
    el('example-status').textContent = 'Recording unavailable. Choose a live task to continue.';
    setStatus(el('example-status').textContent, 'error');
  } finally {
    controller = null;
    setBusy(false);
    el('discover').disabled = false;
  }
};
function resetRepair() {
  originalFailure = null;
  el('repair-review').hidden = true;
}
const repairs = {
  ...extensions,
  'mixed-finish':{
    metric:'estimate_kes', field:'finish', index:1, label:'finish',
    review:'The failed mill order is now a training example. Each new size is checked in both bronze and mill.',
    fresh:[estimate('bronze',1.4,1.3),estimate('mill',1.4,1.3),estimate('bronze',2.1,1.2),estimate('mill',2.1,1.2)]
  }
};
function repairFor(report) {
  const r = report.result;
  if (r.verified || !r.pairs?.length) return;
  for (const [id,plan] of Object.entries(repairs)) {
    const task = presets[id];
    if (report.target !== task.root || report.action !== task.action ||
        JSON.stringify(report.training) !== JSON.stringify(task.training) ||
        JSON.stringify(report.holdouts) !== JSON.stringify(task.holdouts)) continue;
    const pair = r.pairs[plan.index];
    if (!pair?.actual.ok || pair.match || r.pairs.some((p,i)=>i!==plan.index && !p.match) ||
        !r.fields.includes(plan.field) || r.candidate.includes(plan.field)) continue;
    const before = pair.expected.value?.[plan.metric], after = pair.actual.value?.[plan.metric];
    if (Number.isFinite(before) && Number.isFinite(after) && before !== after)
      return { ...plan, id, before, after };
  }
}
function showRepair(report) {
  const previous = report.previousFailure;
  const plan = repairFor(previous ?? report);
  el('repair-panel').hidden = !plan;
  el('repair').hidden = !plan || !!previous;
  el('repair').textContent = report.recordedReplay ? 'See the recorded fix' : 'Review a revised test';
  if (!plan) return;
  const {before,after,label,format,field} = plan;
  const difference = format
    ? 'The smaller input changed the estimate from ' + format(before) + ' to ' + format(after) + '.'
    : 'Without finish, the mill quote was KES ' + Math.abs(after-before).toLocaleString('en') + (after>before?' higher.':' lower.');
  const r = report.result;
  el('repair-title').textContent = !previous ? difference
    : r.verified ? 'The revised rule passed on four new examples.' : 'The revised test did not pass.';
  el('repair-note').textContent = !previous
    ? 'The smaller input omitted the ' + label + '. Add the failed example to training, then verify on four new examples.'
    : difference + (r.verified && r.candidate.includes(field) ? ' The new rule keeps the ' + label + '.' : '') +
      ' Both runs are included in the evidence download.';
}
el('repair').onclick = () => {
  if (controller || !currentReport) return;
  const plan = repairFor(currentReport);
  if (!plan) return;
  if (currentReport.recordedReplay) return playRecorded(recording);
  originalFailure = currentReport;
  const revised = [...originalFailure.training, originalFailure.holdouts[plan.index]];
  const fresh = plan.fresh;
  el('training').value = JSON.stringify(revised,null,2);
  el('holdouts').value = JSON.stringify(fresh,null,2);
  clearReport();
  el('repair-review').hidden = false;
  el('repair-review').textContent = plan.review;
  el('all-examples').open = true;
  previewFixtures();
  showStage(2);
};
el('challenge').onclick = () => selectPreset('mixed-finish');

function showStage(next, scroll = true) {
  stage = next;
  if (next !== 3) {
    el('workspace-title').firstChild.textContent = 'Try it ';
    el('workspace-title').querySelector('span').textContent = 'live.';
  }
  el('guide-heading').classList.toggle('guide-heading-small', next !== 1);
  for (const [i,id] of ['stage-one','stage-two','stage-three'].entries()) el(id).hidden = i + 1 !== next;
  for (const step of document.querySelectorAll('.guide-progress li')) {
    const number = Number(step.dataset.stage);
    step.classList.toggle('done', number < next);
    if (number === next) step.setAttribute('aria-current','step');
    else step.removeAttribute('aria-current');
  }
  if (scroll) {
    const heading = el('stage-' + ['one','two','three'][next-1]).querySelector('h3');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
    el('workspace').scrollIntoView({block:'start'});
  }
}
const fieldLabels = {
  p1:'Acceptable defect fraction', p2:'Rejectable defect fraction', alpha:'Producer risk limit', beta:'Consumer risk limit',
  modelId:'Model', kvQuant:'Cache precision', concurrency:'Concurrent requests', customerRef:'Customer reference',
  product_id:'Product', width_m:'Width (m)', height_m:'Height (m)', finish:'Finish', name:'Customer name', email:'Customer email', phone:'Phone',
  monthlyPrs:'Monthly pull requests', hourlyCostUsd:'Hourly cost (USD)', minutesSavedPerPr:'Minutes saved per PR',
  pickupZone:'Pickup zone', dropoffZone:'Drop-off zone', size:'Parcel size', weightKg:'Weight (kg)', window:'Delivery window'
};
function fieldLabel(key) { return fieldLabels[key] ?? key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2'); }
function setBusy(busy) {
  for (const id of Object.keys(presets)) el(id).disabled = busy;
  el('origin').disabled = busy;
  el('quick-run').disabled = busy;
  el('replay').disabled = busy;
  for (const button of document.querySelectorAll('[data-record]')) button.disabled=busy;
}
function clearReport() {
  currentReport = null;
  el('report').hidden = true;
  el('running-view').hidden = true;
  el('evidence').textContent = '';
  el('export').disabled = true;
  el('copy').disabled = true;
}
export function getLatestReport() {
  if (!currentReport) return { ready: false };
  const { target, action, result } = currentReport;
  return { target, action, recordedReplay: !!currentReport.recordedReplay, verified: result.verified, reason: result.reason, candidate: result.candidate,
    policy: result.policy, fields: result.fields, localFields: result.localFields, holdoutMatches: result.pairs?.filter(p=>p.match).length,
    holdoutCount: result.pairs?.length, calls: result.calls };
}
function disconnect() {
  resetRepair();
  controller?.abort(); controller = null;
  peer?.close(); peer = null;
  el('action').replaceChildren(new Option('Discover an action',''));
  el('action').disabled = true; el('run').disabled = true;
  el('action-description').textContent = 'Discover a public read-only bridge action.';
  el('schema').textContent = '';
}
function recordingForOrigin() {
  return Object.keys(recordSites).find(id => presets[id].root === el('origin').value);
}
el('fallback').onclick = () => openRecording(recordingForOrigin());
function setStatus(message, state = '') {
  el('fallback').hidden = !(stage === 1 && state === 'error' && recordingForOrigin());
  el('status').textContent = message;
  el('status').dataset.state = state;
}
function previewFixtures() {
  const container = el('fixture-preview');
  container.replaceChildren();
  el('sample-fields').replaceChildren();
  try {
    const training = JSON.parse(el('training').value);
    const holdouts = JSON.parse(el('holdouts').value);
    const rows = [...training, ...holdouts];
    const keys = [...new Set(rows.flatMap(row => Object.keys(row)))];
    for (const [key,value] of Object.entries(training[0] ?? {})) {
      const field = document.createElement('div'); field.className = 'sample-field';
      const label = document.createElement('span'); label.textContent = fieldLabel(key);
      if (selected() && !Object.hasOwn(selected().inputSchema.properties ?? {}, key)) {
        label.textContent += ' (stays local)';
        field.classList.add('local');
      }
      const content = document.createElement('strong'); content.textContent = typeof value === 'object' ? JSON.stringify(value) : String(value).replace('balustrade-horizontal-bars','Horizontal bar railing');
      field.append(label,content); el('sample-fields').append(field);
    }
    el('fixture-count').textContent = `${training.length} learning example(s) and ${holdouts.length} fresh verification example(s)`;
    const table = document.createElement('table');
    const header = table.createTHead().insertRow();
    for (const label of ['Field', ...training.map((_, i) => `Train ${i+1}`), ...holdouts.map((_, i) => `Test ${i+1}`)]) {
      const cell = document.createElement('th'); cell.textContent = label; header.append(cell);
    }
    const body = table.createTBody();
    for (const key of keys) {
      const row = body.insertRow();
      for (const value of [key, ...rows.map(row => row[key] ?? '-')]) row.insertCell().textContent = typeof value === 'object' ? JSON.stringify(value) : String(value);
      if (selected() && !Object.hasOwn(selected().inputSchema.properties ?? {}, key)) row.className = 'local';
    }
    container.append(table);
  } catch { container.textContent = 'Enter valid example JSON to preview the data.'; }
}
function selectPreset(id) {
  if (controller) return;
  disconnect();
  clearReport();
  showStage(1, false);
  el('custom-site').open = false;
  const preset = presets[id];
  for (const key of Object.keys(presets)) el(key).setAttribute('aria-pressed', String(key === id));
  el('preset-description').textContent = el(id).querySelector('small').textContent;
  preferred = preset.action;
  el('origin').value = preset.root;
  el('training').value = JSON.stringify(preset.training,null,2);
  el('holdouts').value = JSON.stringify(preset.holdouts,null,2);
  setStatus('');
  previewFixtures();
  el('flow-source').textContent = 'Synthetic fixtures ready';
  el('flow-target').textContent = new URL(preset.root).hostname;
}
for (const id of Object.keys(presets)) el(id).onclick = () => selectPreset(id);
el('origin').oninput = () => {
  if (controller) return;
  disconnect(); clearReport(); preferred = null;
  for (const key of Object.keys(presets)) el(key).setAttribute('aria-pressed','false');
  el('preset-description').textContent = 'Custom website';
  setStatus('');
};
function selected() { return peer?.actions.find(action => action.name === el('action').value); }
function showAction() {
  const action = selected();
  el('schema').textContent = action ? JSON.stringify(action.inputSchema,null,2) : '';
  el('action-description').textContent = action?.description ?? '';
  el('run').disabled = !action;
}
el('action').onchange = () => { resetRepair(); showAction(); previewFixtures(); };
for (const id of ['training','holdouts']) el(id).addEventListener('input', () => { resetRepair(); previewFixtures(); });

async function discoverPeer(approved = false) {
  if (controller) return;
  let root;
  try { root = new URL(el('origin').value).href; } catch { setStatus('Enter a valid public site URL.', 'error'); return; }
  if (!approved && !confirm('Contact ' + new URL(root).origin + ' to read its public manifest and action catalog? No task input is sent.')) return;
  disconnect();
  controller = new AbortController();
  setBusy(true); el('discover').disabled = true; setStatus('Connecting to the published action catalog...', 'running');
  try {
    peer = await openReadOnlyPeer(root,controller.signal);
    if (!peer.actions.length) {
      disconnect();
      throw Error('No public read-only bridge actions found. Choose a different website.');
    }
    el('action').replaceChildren(new Option('Select read-only action',''));
    for (const action of peer.actions) el('action').add(new Option(action.name,action.name));
    el('action').disabled = false;
    if (peer.actions.some(a=>a.name===preferred)) el('action').value=preferred;
    setStatus('');
    el('preset-description').textContent = preferred ? document.querySelector('.presets button[aria-pressed="true"] strong')?.textContent + ' at ' + peer.brand : peer.brand + ' | ' + new URL(root).hostname;
    el('connection-details').open = !selected();
    showAction(); previewFixtures(); showStage(2);
  } catch(error) { setStatus(error.name === 'AbortError' ? 'The website took too long to respond. Try again or choose another task.' : error.message, 'error'); }
  finally { controller = null; setBusy(false); el('discover').disabled = false; }
}
el('discover').onclick = () => discoverPeer();
function addRow(container, name, state, rejected = false) {
  const row = document.createElement('div'); row.className = 'result-row';
  const text = document.createElement('span'); text.textContent = name;
  const badge = document.createElement('b'); badge.className = rejected ? 'bad' : ''; badge.textContent = state;
  if (state === 'Outside schema') badge.className = 'local';
  row.append(text,badge); container.append(row);
}
function render(report) {
  currentReport = report;
  showRepair(report);
  el('workspace-title').firstChild.textContent = report.recordedReplay ? 'Recorded ' : 'Try it ';
  el('workspace-title').querySelector('span').textContent = report.recordedReplay ? 'example.' : 'live.';
  el('developer').hidden = !report.result.verified || !!report.recordedReplay;
  el('developer').open = false;
  const r = report.result;
  for (const id of ['fields','attempts','holdout-results']) el(id).classList.remove('muted','empty');
  el('verdict').className = 'verdict ' + (r.verified ? 'pass' : 'fail');
  el('verdict').textContent = r.verified ? 'Verified on live responses' : 'Verification incomplete';
  const total = (r.fields?.length ?? 0) + (r.localFields?.length ?? 0);
  const removed = r.verified ? r.fields.length - r.candidate.length : 0;
  el('result-heading').textContent = r.verified
    ? (removed ? (removed === 1 ? 'Same result without one action field.' : 'Same result with ' + removed + ' fewer action fields.') : 'The full action input matched.')
    : 'Sharing rule withheld';
  el('result-explanation').textContent = r.verified ? `All tested responses matched. The schema excluded ${r.localFields.length} local fields before testing. Of ${r.fields.length} action fields, ${removed} could be omitted on these examples.` : r.reason;
  el('full').textContent = r.fields ? total : '—';
  el('retained').textContent = (r.verified ? r.candidate.length : null) ?? '—';
  el('holds').textContent = r.pairs ? r.pairs.filter(p=>p.match).length + '/' + r.pairs.length : '—';
  el('policy').textContent = r.policy ? JSON.stringify(r.policy,null,2) : 'No validated policy.';
  el('copy').disabled = !r.verified || !!report.recordedReplay;
  if (report.recordedReplay) {
    el('verdict').textContent = 'Recorded example / 24 Dec 2026 / ' + (r.verified ? 'Passed' : 'Failed');
    el('result-explanation').textContent = 'Recorded responses from ' + recordSites[repairFor(report.previousFailure ?? report).id] + '. No peer was contacted during replay.';
  }
  el('fields').replaceChildren();
  for (const key of r.fields ?? []) addRow(el('fields'),fieldLabel(key),r.verified ? (r.candidate.includes(key) ? 'Share' : 'Omit after testing') : 'Unverified', r.verified && !r.candidate.includes(key));
  for (const key of r.localFields ?? []) addRow(el('fields'),fieldLabel(key),'Outside schema',true);
  el('profile-count').textContent = '';
  el('call-count').textContent = r.calls + (report.recordedReplay ? ' recorded calls' : ' live calls');
  el('trace-status').textContent = r.verified ? 'Verified' : 'Incomplete';
  el('holdout-results').replaceChildren();
  for (const [i,pair] of (r.pairs ?? []).entries()) {
    const row = document.createElement('div'); row.className = 'holdout-row';
    for (const [label,outcome] of [[`Test ${i+1}: full`,pair.expected],[`Test ${i+1}: reduced`,pair.actual]]) {
      const cell = document.createElement('div'); const caption = document.createElement('small'); caption.textContent = label;
      const value = document.createElement('strong'); value.textContent = outcome.ok ? summarizeOutcome(outcome.value) : 'Failed'; value.title = JSON.stringify(outcome.value);
      cell.append(caption,value); row.append(cell);
    }
    const badge = document.createElement('b'); badge.textContent = pair.match ? 'MATCH' : 'FAILED'; badge.className = pair.match ? '' : 'bad'; row.append(badge); el('holdout-results').append(row);
  }
  el('attempts').replaceChildren();
  const trials = r.attempts ?? [];
  const rejected = trials.filter(trial => trial.status === 'schema rejected').length;
  if (rejected) addRow(el('attempts'),`${rejected} invalid subsets skipped`,'Schema checked');
  for (const trial of trials.filter(trial => trial.status !== 'schema rejected')) addRow(el('attempts'),trial.keys.join(', ') || 'No fields',trial.status,trial.status !== 'matched');
  for (const [i,pair] of (r.pairs ?? []).entries()) addRow(el('attempts'),'Holdout ' + (i+1),pair.match ? 'Matched' : 'Failed',!pair.match);
  el('evidence').textContent = JSON.stringify(report,null,2);
  el('export').disabled = false;
  el('flow-source').textContent = 'Fields available locally';
  el('flow-target').textContent = r.verified ? 'Fields allowed by rule' : 'No validated rule';
  el('running-view').hidden = true; el('report').hidden = false;
  el('result-heading').tabIndex = -1;
  el('result-heading').focus({preventScroll:true});
}
function summarizeOutcome(value) {
  if (value && typeof value === 'object') {
    if (Number.isFinite(value.totalRequiredGb)) return value.totalRequiredGb + ' GB';
    if (Number.isFinite(value.n) && Number.isFinite(value.c)) return value.n + ' samples, accept up to ' + value.c;
    for (const [key,currency] of [['estimate_kes','KES'],['monthlySavingsUsd','USD']]) {
      if (typeof value[key] === 'number') return new Intl.NumberFormat('en',{style:'currency',currency,maximumFractionDigits:2}).format(value[key]);
    }
    return 'Response captured';
  }
  return String(value);
}
async function runCompilation(approved = false) {
  const action = selected();
  if (!action || controller) return;
  let training, holdouts;
  try { training=JSON.parse(el('training').value); holdouts=JSON.parse(el('holdouts').value); }
  catch { setStatus('Enter valid JSON arrays.', 'error'); return; }
  if (!approved && !confirm('Run bounded read-only tests at ' + peer.origin + ' with the fictional action fields shown? Fields outside the published schema will stay local.')) return;
  const activePeer = peer;
  clearReport();
  el('running-view').hidden = false;
  el('live-count').textContent = 'Preparing the experiment...';
  setStatus('');
  showStage(3);
  controller=new AbortController();
  setBusy(true);
  el('run').disabled=true; el('discover').disabled=true; el('cancel').disabled=false; el('action').disabled=true; el('origin').disabled=true;
  try {
    const result = await compileLivePolicy(action,training,holdouts,args=>activePeer.call(action,args),{signal:controller.signal,progress:({calls})=>{ el('live-count').textContent = 'Live action call ' + calls; }});
    if (controller.signal.aborted) throw Error('Test cancelled. Choose a task to try again.');
    render({ recordedAt:new Date().toISOString(),target:activePeer.root,manifestHash:activePeer.manifestHash,excludedActions:activePeer.excluded,action:action.name,training,holdouts,result,previousFailure:originalFailure ?? undefined });
    setStatus('');
  } catch(error) {
    el('running-view').hidden = true;
    if (controller.signal.aborted) error = new Error('Test cancelled. Reconnect to try again.');
    showStage(peer ? 2 : 1);
    setStatus(error.message, 'error');
  }
  finally { controller=null; setBusy(false); el('run').disabled=!peer; el('discover').disabled=false; el('cancel').disabled=true; el('action').disabled=!peer; }
}
el('run').onclick = () => runCompilation();
el('quick-run').onclick = () => {
  if (controller) return;
  selectPreset('default-finish');
  showStage(1);
};
el('back-task').onclick = () => {
  if (controller) return;
  if (originalFailure) selectPreset(repairFor(originalFailure).id);
  disconnect(); clearReport(); showStage(1); setStatus('');
};
el('restart').onclick = () => {
  if (controller) return;
  if (originalFailure) selectPreset(repairFor(originalFailure).id);
  disconnect(); clearReport(); showStage(1); setStatus('');
};
el('cancel').onclick = () => {
  controller?.abort();
  peer?.close();
  peer=null;
  el('cancel').disabled=true;
  el('live-count').textContent='Cancelling...';
};
el('copy').onclick = async () => {
  if (!currentReport?.result.verified || currentReport.recordedReplay) return;
  try {
    await navigator.clipboard.writeText(el('policy').textContent);
    setStatus('Copied validated rule.');
  } catch { setStatus('Clipboard unavailable. Select the rule text to copy it manually.', 'error'); }
};
function downloadJson(name, data) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  link.download = name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
el('export').onclick = () => downloadJson('peerproof-live-policy.json',currentReport);
el('baseline').onclick = () => {
  if (!currentReport?.result.verified || currentReport.recordedReplay) return;
  const { target, action, manifestHash, result } = currentReport;
  downloadJson('baseline.json',{ target, action, manifestHash, fields: result.candidate });
};
function setTheme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  el('theme').setAttribute('aria-pressed', String(light));
  el('theme-icon').textContent = light ? '\u2600' : '\u263e';
  el('theme-label').textContent = light ? 'Light appearance' : 'Dark appearance';
  try { localStorage.setItem('peerproof-workbench-theme', light ? 'light' : 'dark'); } catch {}
}
try { setTheme(localStorage.getItem('peerproof-workbench-theme') === 'light'); } catch { setTheme(false); }
el('theme').onclick = () => setTheme(document.documentElement.dataset.theme !== 'light');
for (const link of document.querySelectorAll('.nav-link')) link.onclick = () => {
  for (const item of document.querySelectorAll('.nav-link')) item.classList.toggle('active',item === link);
};
selectPreset('default-finish');
import('./runtime/index.js').then(({boot})=>boot('#agent-app',{originUrl:new URL('./',import.meta.url).href,sandboxWorkerUrl:new URL('./runtime/sandbox-worker.js',import.meta.url).href})).catch(()=>{});
