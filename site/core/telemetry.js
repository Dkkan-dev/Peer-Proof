const $ = id => document.getElementById(id);
const labels = { demo: 'Fixture', consent: 'Consent', allow: 'Approved', read: 'Read', inspect: 'Report', blocked: 'Blocked', warning: 'Flagged', error: 'Stopped' };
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
  $('map-stage').dataset.hop = step.hop;
  $('gate-state').textContent = step.type === 'warning' ? 'Flagged' : step.hop.startsWith('blocked') ? 'Blocked' : step.type === 'error' ? 'Stopped' : step.type === 'consent' ? (mode === 'demo' ? 'Simulated gate' : 'Awaiting consent') : step.hop === 'idle' ? 'Standby' : mode === 'demo' ? 'Simulated' : 'Approved';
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
  $('recorder-mode').textContent = mode === 'demo' ? 'Local fixture · simulated telemetry' : mode === 'live' ? 'Live public-file inspection' : 'Awaiting inspection';
  $('trace-counter').textContent = 'Step 0/0';
  $('trace-scrubber').max = '0';
  $('trace-scrubber').value = '0';
  $('trace-scrubber').disabled = true;
  $('trace-play').disabled = true;
  $('trace-steps').replaceChildren();
  $('trace-caption').textContent = 'Run an inspection or replay a local fixture.';
  $('map-stage').dataset.hop = 'idle';
  $('gate-state').textContent = 'Standby';
}

export function recordTelemetry(message, type, hop) {
  stopPlayback();
  const direction = hop ?? ({ allow: 'outbound', read: 'return', inspect: 'return', blocked: 'blocked', warning: 'blocked', error: 'idle' })[type] ?? 'idle';
  steps.push({ message, type, hop: direction });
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
}

export async function reportDigest(report) {
  const payload = JSON.stringify({ version: 1, report });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}
