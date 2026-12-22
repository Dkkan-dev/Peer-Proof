import { fields, minimise, trial } from './core/minimum.js';
import { deployment, isDeploymentOrigin } from './core/deployment.js';

const el = id => document.getElementById(id);
const service = el('service');
const partner = deployment.partnerOrigin;
const verify = el('verify-quotes');
el('partner-check').hidden = !isDeploymentOrigin(location, deployment.peerOrigin);
el('partner-scope').textContent = 'Send the original and reduced synthetic examples to ' + partner + ' to repeat the quotes. No AI calls.';
let report;
let cancelCheck;
const boxes = fields.map(key => {
  const label = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.value = key;
  box.checked = true;
  box.addEventListener('change', () => render());
  const line = document.createElement('i');
  const state = document.createElement('span');
  label.append(box, ({ weight_kg: 'Weight (kg)', customer_id: 'Customer ID' })[key] ?? key.replaceAll('_',' '), line, state);
  el('field-lines').append(label);
  return box;
});

function render(result = null) {
  cancelCheck?.();
  report = result;
  const selected = boxes.filter(box => box.checked).map(box => box.value);
  const run = trial(service.value, selected);
  for (const box of boxes) box.parentElement.lastChild.textContent = box.checked ? 'Shared' : 'Held back';
  el('field-total').textContent = selected.length + ' / ' + fields.length + ' fields';
  const prices = cents => cents.map(c => c === null ? '—' : 'S$' + (c / 100).toFixed(2)).join(' · ');
  el('price-base').textContent = prices(trial(service.value, fields).cents);
  el('price-current').textContent = prices(run.cents);
  el('quote-output').textContent = run.pass
    ? 'All three quotes match' + (result ? ' with ' + result.reductionPercent + '% fewer fields.' : '.')
    : 'Quote unavailable. Restore a required field or find the minimum.';
  el('quote-output').classList.toggle('missing', !run.pass);
  el('proof').hidden = !result;
  el('partner-result').textContent = '';
  if (!result) return;
  el('min-proof').textContent = 'Tested ' + result.trials.length +
    ' policies. No smaller set matched all three examples. This rule covers only this simulated service.';
  el('min-policy').textContent = JSON.stringify(result.policy, null, 2).replace(/\[\s+([^\]]+)\]/, (_, s) => '[' + s.trim().replace(/,\s+/g, ', ') + ']');
}

function setFields(result) {
  for (const box of boxes) box.checked = !result || result.after.keys.includes(box.value);
  render(result);
}
function run() {
  setFields(minimise(service.value));
}
el('optimise').onclick = run;
el('start-min').onclick = () => {
  run();
  service.focus({ preventScroll: true });
  el('experiment').scrollIntoView({ block: 'start' });
};
el('restore').onclick = () => setFields(null);
service.onchange = () => report ? run() : setFields(null);
render();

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
