import { experiment, minimise, trial, checkCaller, policy } from './core/minimum.js';
import { scenarios } from './core/scenarios.js';
import { mountBuilder } from './builder.js';
import { deployment, isDeploymentOrigin } from './core/deployment.js';

import { framesFor, scoreGuess } from './core/play.js';
import { verifyDelivery } from './core/assistant-lab.js';
let timer, frames, replayResult, challenge;
const el = id => document.getElementById(id);
const service = el('service');
const partner = deployment.partnerOrigin;
const verify = el('verify-quotes');
el('partner-scope').textContent = 'Send only the minimum synthetic fields to ' + partner + '. Compare its prices and observed fields with the local baseline. No AI calls.';
let report, cancelCheck, scenario, custom, boxes;
let category = 'delivery';
const task = () => category === 'delivery' ? service.value : category;

function showScenario() {
  resetMode();
  scenario = experiment(task(), custom);
  el('scenario-view').hidden = false;
  el('service-label').hidden = !scenario.courier;
  el('partner-check').hidden = !scenario.courier || !isDeploymentOrigin(location, deployment.peerOrigin);
  const title = scenario.title.split(' ');
  const accent = document.createElement('span');
  accent.textContent = title.pop() + '.';
  el('min-title').replaceChildren(title.join(' ') + ' ', accent);
  el('task-goal').textContent = scenario.goal;
  el('field-lines').replaceChildren();
  boxes = scenario.fields.map(key => {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = key;
    box.addEventListener('change', () => {
      if (!challenge) resetMode();
      else el('game-status').textContent = 'Check your answer when ready.';
      render();
    });
    const name = document.createElement('b');
    name.textContent = ({ weight_kg: 'Weight (kg)', customer_id: 'Customer ID' })[key] ?? key.replaceAll('_',' ');
    label.append(box, name, document.createElement('i'), document.createElement('span'));
    el('field-lines').append(label);
    return box;
  });
  setFields(null);
  compareCaller();
}

function render(result = null) {
  cancelCheck?.();
  report = result;
  const selected = boxes.filter(box => box.checked).map(box => box.value);
  const run = trial(task(), selected, custom);
  for (const box of boxes) box.parentElement.lastChild.textContent = box.checked ? 'Shared' : 'Held back';
  el('field-total').textContent = selected.length + ' / ' + scenario.fields.length + ' fields';
  const format = values => values.map(v => v === null ? '—' : scenario.courier ? 'S$' + (v / 100).toFixed(2) : v).join(' · ');
  el('price-base').textContent = format(scenario.cases.map(c => c.expected));
  el('price-current').textContent = format(run.outputs);
  const count = run.outputs.filter((v,i) => v === scenario.cases[i].expected).length;
  el('quote-output').textContent = count + ' of ' + scenario.cases.length + ' results match' +
    (result ? ' · ' + result.reductionPercent + '% fewer fields' : run.pass ? '.' : ' · Try restoring a field.');
  el('quote-output').classList.toggle('missing', !run.pass);
  el('proof').hidden = !result;
  el('partner-result').textContent = '';
  if (!result) return;
  const tied = result.minima.length;
  el('min-proof').textContent = 'Tested ' + result.trials.length + ' policies. ' +
    (tied > 1 ? tied + ' equally small policies work. ' : 'No smaller set worked. ') +
    (category === 'custom' ? 'Only these examples were tested. Evidence includes all entered values.' : 'Applies only to this simulation.');
  const alternatives = el('alternatives');
  alternatives.hidden = tied < 2;
  alternatives.querySelector('div').replaceChildren();
  for (const keys of result.minima) {
    if (keys.join() === result.after.keys.join()) continue;
    const button = document.createElement('button');
    button.className = 'preset';
    button.textContent = keys.join(', ');
    button.onclick = () => setFields({ ...result, after: trial(task(), keys, custom), policy: policy(keys) });
    alternatives.querySelector('div').append(button);
  }
  el('min-policy').textContent = JSON.stringify(result.policy, null, 2);
}

function setFields(result) {
  for (const box of boxes) box.checked = !result || result.after.keys.includes(box.value);
  render(result);
}
function run() {
  setFields(minimise(task(), custom));
}
el('optimise').onclick = () => {
  if (challenge) el('game-status').textContent = scoreGuess(task(), boxes.filter(b => b.checked).map(b => b.value), custom);
  else { resetMode(); run(); }
};
el('start-min').onclick = () => {
  el('scenario-list').firstElementChild.click();
  service.value = 'standard';
  showScenario();
  run();
  el('optimise').focus({ preventScroll: true });
  el('experiment').scrollIntoView({ block: 'start' });
};
el('restore').onclick = () => { if (!challenge) resetMode(); else el('game-status').textContent = 'Try again.'; setFields(null); };
service.onchange = () => {
  const rerun = Boolean(report);
  showScenario();
  if (rerun) run();
};
function clearCustom() {
  resetMode();
  cancelCheck?.();
  custom = report = null;
  el('scenario-view').hidden = true;
}
const applyDraft = mountBuilder(clearCustom, value => {
  custom = value;
  showScenario();
  run();
  el('scenario-view').scrollIntoView({ block: 'start' });
});
for (const key of ['delivery', ...Object.keys(scenarios), 'custom']) {
  const button = document.createElement('button');
  button.textContent = key === 'custom' ? '+ Create your own' : key[0].toUpperCase() + key.slice(1);
  button.setAttribute('aria-pressed', key === category);
  button.onclick = () => {
    if (key === category) return;
    clearCustom();
    category = key;
    for (const item of el('scenario-list').children) item.setAttribute('aria-pressed', item === button);
    el('builder').hidden = key !== 'custom';
    if (key !== 'custom') showScenario();
  };
  el('scenario-list').append(button);
}

let callers = [];
const caller = el('caller');
function compareCaller() {
  if (!callers.length) return;
  const run = checkCaller(scenario, callers[caller.selectedIndex]);
  const keys = Object.keys(run.payloads[0]);
  el('caller-output').textContent = (run.pass ? 'Matches all examples.' : 'Does not match all examples.') +
    ' Fields passed to the task · ' + (keys.join(', ') || 'none');
}
caller.onchange = compareCaller;
el('network-file').onchange = async event => {
  const file = event.target.files[0];
  callers = [];
  caller.replaceChildren();
  caller.hidden = true;
  el('caller-output').textContent = '';
  if (!file) return;
  try {
    if (file.size > 262144) throw Error();
    const { tools } = JSON.parse(await file.text());
    if (file !== event.target.files[0]) return;
    if (!Array.isArray(tools) || !tools.length || tools.length > 256 ||
        tools.some(t => typeof t?.name !== 'string' || !t.name.trim())) throw Error();
    callers = tools;
    tools.forEach((t,i) => caller.add(new Option(t.name, i)));
    caller.hidden = false;
    compareCaller();
  } catch {
    el('caller-output').textContent = 'Choose a network JSON with 1–256 named tools, up to 256 KiB.';
  }
};
showScenario();

function download(name, data, id = report.task) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = 'peerproof-' + id + '-' + name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
el('save-policy').onclick = () => download('policy', report.policy);
el('save-proof').onclick = () => download('evidence', report);

verify.onclick = async () => {
  if (!report || !scenario.courier || cancelCheck) return;
  const controller = new AbortController();
  const status = el('partner-result');
  verify.disabled = true;
  delete report.partner;
  status.textContent = 'Waiting for the courier…';
  cancelCheck = () => {
    controller.abort();
    verify.disabled = false;
    cancelCheck = null;
  };
  try {
    const receipt = await verifyDelivery(report.task, controller.signal);
    if (controller.signal.aborted) return;
    report.partner = receipt;
    status.textContent = receipt.pass ? 'Partner received only ' + receipt.reducedFields.join(', ') + ' and confirmed all three prices.' : 'Partner prices or observed fields did not match.';
  } catch {
    if (!controller.signal.aborted) status.textContent = 'Partner unavailable. Local results are unchanged.';
  } finally {
    if (!controller.signal.aborted) cancelCheck();
  }
};

function resetMode() {
  clearInterval(timer);
  timer = null;
  challenge = false;
  el('film').hidden = true;
  el('game-status').textContent = '';
  el('challenge').textContent = 'Challenge yourself';
  el('optimise').textContent = 'Find minimum';
}
function pause() {
  clearInterval(timer);
  timer = null;
  el('pause-film').textContent = 'Play';
}
function showFrame(index) {
  const frame = frames[index];
  el('frame').value = index;
  el('frame-count').textContent = (index + 1) + ' / ' + frames.length;
  el('frame-caption').textContent = frame.caption;
  for (const box of boxes) box.checked = frame.keys.includes(box.value);
  const last = index === frames.length - 1;
  render(last ? replayResult : null);
  el('film-before').textContent = replayResult.before.keys.length + ' fields · ' + el('price-base').textContent;
  el('film-now').textContent = frame.keys.length + ' fields · ' + el('price-current').textContent;
  if (last) pause();
}
function play() {
  if (+el('frame').value === frames.length - 1) showFrame(0);
  el('pause-film').textContent = 'Pause';
  timer = setInterval(() => showFrame(+el('frame').value + 1), 1000);
}
function watch() {
  resetMode();
  replayResult = minimise(task(), custom);
  frames = framesFor(replayResult, custom);
  el('film').hidden = false;
  el('frame').max = frames.length - 1;
  showFrame(0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) pause();
  else play();
}
el('watch').onclick = watch;
el('pause-film').onclick = () => timer ? pause() : play();
el('frame').oninput = e => { pause(); showFrame(+e.target.value); };
el('challenge').onclick = () => {
  if (challenge) { resetMode(); run(); return; }
  resetMode();
  challenge = true;
  setFields(null);
  el('challenge').textContent = 'Reveal minimum';
  el('optimise').textContent = 'Check my answer';
  el('game-status').textContent = 'Uncheck as many fields as you can without changing any results.';
};
function promptAssistant(message) {
  const input = document.querySelector('#agent-app .ns-input');
  el('assistant').scrollIntoView();
  if (!input) return;
  input.value = message;
  input.dispatchEvent(new Event('input', { bubbles:true }));
  input.focus({ preventScroll:true });
}
el('draft-ai').onclick = () => promptAssistant('Draft a fictional scenario using website_draft_scenario for this task: ' +
  (el('draft-prompt').value.trim() || el('draft-prompt').placeholder));
el('ask-verify').onclick = () => promptAssistant('Use website_verify_delivery for ' + service.value + ' delivery and compare the partner prices.');
function offer(text) {
  el('assistant-offer').hidden = false;
  el('offer-text').textContent = text;
  el('load-draft').hidden = el('save-receipt').hidden = true;
}
document.addEventListener('lab-draft', ({ detail }) => {
  offer('Draft ready · ' + detail.title + ' · ' + detail.fields.join(', ') + ' · ' + detail.rows.length + ' examples. Load to edit before testing.');
  el('load-draft').hidden = false;
  el('load-draft').onclick = () => {
    el('scenario-tools').open = true;
    el('scenario-list').lastElementChild.click();
    applyDraft(detail);
    el('builder').scrollIntoView();
  };
});
document.addEventListener('lab-receipt', ({ detail }) => {
  if (!detail) return offer('No new partner comparison yet.');
  if (detail.status) return offer(detail.status);
  offer(detail.pass ? 'Partner matched all three ' + detail.task + ' prices with ' + detail.reducedFields.length + ' of 8 fields.' : 'Partner comparison failed.');
  el('save-receipt').hidden = false;
  el('save-receipt').onclick = () => download('partner', detail, detail.task);
});
