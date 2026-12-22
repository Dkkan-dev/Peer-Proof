import { experiment, minimise, trial, checkCaller, policy } from './core/minimum.js';
import { scenarios } from './core/scenarios.js';
import { mountBuilder } from './builder.js';
import { deployment, isDeploymentOrigin } from './core/deployment.js';

const el = id => document.getElementById(id);
const service = el('service');
const partner = deployment.partnerOrigin;
const verify = el('verify-quotes');
el('partner-scope').textContent = 'Send the original and reduced synthetic examples to ' + partner + ' to repeat the quotes. No AI calls.';
let report, cancelCheck, scenario, custom, boxes;
let category = 'delivery';
const task = () => category === 'delivery' ? service.value : category;

function showScenario() {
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
    box.addEventListener('change', () => render());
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
el('optimise').onclick = run;
el('start-min').onclick = () => {
  if (!el('scenario-view').hidden) run();
  el('scenario-list').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  el('experiment').scrollIntoView({ block: 'start' });
};
el('restore').onclick = () => setFields(null);
service.onchange = () => {
  const rerun = Boolean(report);
  showScenario();
  if (rerun) run();
};
function clearCustom() {
  cancelCheck?.();
  custom = report = null;
  el('scenario-view').hidden = true;
}
mountBuilder(clearCustom, value => {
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

function download(name, data) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  link.download = 'peerproof-' + report.task + '-' + name + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
el('save-policy').onclick = () => download('policy', report.policy);
el('save-proof').onclick = () => download('evidence', report);

verify.onclick = () => {
  if (!report || !scenario.courier || cancelCheck) return;
  const frame = document.createElement('iframe');
  frame.hidden = true;
  frame.referrerPolicy = 'no-referrer';
  frame.src = new URL(deployment.partnerPath + 'quote.html', partner).href;
  const status = el('partner-result');
  verify.disabled = true;
  delete report.partner;
  status.textContent = 'Waiting for the courier…';
  const timeout = setTimeout(() => finish('Partner unavailable. Local results are unchanged.'), 10000);
  function finish(message) {
    clearTimeout(timeout);
    window.removeEventListener('message', receive);
    frame.remove();
    verify.disabled = false;
    cancelCheck = null;
    status.textContent = message;
  }
  cancelCheck = () => finish('');
  function receive(event) {
    if (event.origin !== partner || event.source !== frame.contentWindow || event.data?.type !== 'peerproof:receipt') return;
    const { cents } = event.data;
    const expected = [...report.before.cents, ...report.after.cents];
    const pass = Array.isArray(cents) && cents.length === expected.length && expected.every((n,i) => n === cents[i]);
    report.partner = { origin: partner, pass, ...(pass && { cents }) };
    finish(pass ? 'Partner confirmed all three prices before and after.' : 'Partner results did not match.');
  }
  window.addEventListener('message', receive);
  frame.onload = () => {
    frame.contentWindow?.postMessage({ type: 'peerproof:quote', task: report.task,
      inputs: [...report.before.payloads, ...report.after.payloads] }, partner);
  };
  document.body.append(frame);
};
