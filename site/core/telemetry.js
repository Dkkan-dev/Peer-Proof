const $ = id => document.getElementById(id);
const labels = { demo: 'Fixture', consent: 'Consent', allow: 'Approved', read: 'Read', inspect: 'Report', blocked: 'Blocked', warning: 'Flagged', error: 'Stopped', call: 'Enter', return: 'Return', stub: 'Stub', injection: 'Injection' };
let steps = [];
let selectedStep = -1;
let playback = null;
let mode = 'idle';

function stopPlayback() {
  clearInterval(playback);
  playback = null;
  $('trace-play').textContent = '▶';
  $('trace-play').setAttribute('aria-label', 'Play recorded events');
}

function renderStep(index) {
  if (!steps.length) return;
  selectedStep = Math.max(0, Math.min(index, steps.length - 1));
  const step = steps[selectedStep];
  $('trace-counter').textContent = `Step ${selectedStep + 1}/${steps.length}`;
  $('trace-scrubber').value = selectedStep;
  $('trace-caption').textContent = step.message;
  const stack = $('call-stack');
  stack.replaceChildren();
  for (const [depth, frame] of (step.stack ?? []).entries()) {
    const row = document.createElement('li');
    row.textContent = `${String(depth).padStart(2, '0')}  ${frame}`;
    stack.append(row);
  }
  if (!stack.children.length) {
    const row = document.createElement('li');
    row.textContent = 'No agent frame selected.';
    stack.append(row);
  }
  $('map-stage').dataset.hop = step.hop;
  $('gate-state').textContent = step.type === 'warning' ? 'Flagged' : step.hop.startsWith('blocked') || step.type === 'blocked' ? 'Blocked' : step.type === 'error' ? 'Stopped' : step.type === 'consent' ? (mode === 'demo' ? 'Simulated gate' : 'Awaiting consent') : step.hop === 'idle' ? 'Standby' : mode === 'demo' ? 'Simulated' : 'Approved';
  for (const button of $('trace-steps').children) {
    const active = Number(button.dataset.step) === selectedStep;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

export function resetTelemetry(nextMode = 'idle') {
  stopPlayback();
  mode = nextMode;
  steps = [];
  selectedStep = -1;
  $('recorder-mode').textContent = mode === 'demo' ? 'Local fixture · scripted probe trace' : mode === 'live' ? 'Public-file inspection · scripted probes' : 'Awaiting inspection';
  $('trace-counter').textContent = 'Step 0/0';
  $('trace-scrubber').max = '0';
  $('trace-scrubber').value = '0';
  $('trace-scrubber').disabled = true;
  $('trace-play').disabled = true;
  $('export-trace').disabled = true;
  $('call-stack').replaceChildren();
  const empty = document.createElement('li'); empty.textContent = 'No agent frame selected.'; $('call-stack').append(empty);
  $('trace-steps').replaceChildren();
  $('trace-caption').textContent = 'Run an inspection or replay a local fixture.';
  $('map-stage').dataset.hop = 'idle';
  $('gate-state').textContent = 'Standby';
}

export function recordTelemetry(message, type, hop, details = {}) {
  stopPlayback();
  const direction = hop ?? ({ allow: 'outbound', read: 'return', inspect: 'return', blocked: 'blocked', warning: 'blocked', error: 'idle', call: 'outbound', return: 'return' })[type] ?? 'idle';
  steps.push({ sequence: steps.length + 1, message, type, hop: direction, stack: details.stack ?? [], ...(details.reason ? { reason: details.reason } : {}) });
  const index = steps.length - 1;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'step-pill';
  button.dataset.step = index;
  button.textContent = `${index + 1} ${labels[type] ?? 'Event'}`;
  button.addEventListener('click', () => { stopPlayback(); renderStep(index); });
  $('trace-steps').append(button);
  $('trace-scrubber').max = String(index);
  $('trace-scrubber').disabled = index === 0;
  $('trace-play').disabled = index === 0;
  $('export-trace').disabled = false;
  renderStep(index);
}

export function initTelemetry() {
  resetTelemetry();
  $('trace-scrubber').addEventListener('input', event => { stopPlayback(); renderStep(Number(event.target.value)); });
  $('trace-play').addEventListener('click', () => {
    if (playback !== null) { stopPlayback(); return; }
    if (selectedStep >= steps.length - 1) renderStep(0);
    $('trace-play').textContent = 'Ⅱ';
    $('trace-play').setAttribute('aria-label', 'Pause recorded events');
    playback = setInterval(() => {
      if (selectedStep >= steps.length - 1) { stopPlayback(); return; }
      renderStep(selectedStep + 1);
    }, 650);
  });
  $('export-trace').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ version: 1, mode, events: steps }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'peerproof-execution-trace.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

export async function reportDigest(report) {
  const payload = JSON.stringify({ version: 1, report });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
