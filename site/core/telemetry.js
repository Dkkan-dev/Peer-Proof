const $ = id => document.getElementById(id);
const labels = { demo: 'Fixture', consent: 'Consent', allow: 'Approved', read: 'Read', inspect: 'Report', blocked: 'Blocked', warning: 'Flagged', error: 'Stopped', call: 'Enter', return: 'Return', stub: 'Stub', injection: 'Injection' };
let steps = [];
let selectedStep = -1;
let playback = null;
let mode = 'idle';

function stopPlayback() {
  clearTimeout(playback);
  playback = null;
  $('trace-play').textContent = '▶';
  $('trace-play').setAttribute('aria-label', 'Play recorded events');
  $('playback-status').textContent = steps.length ? 'Paused' : 'Ready';
}

function describeStep(step) {
  if (step.reason === 'canary') return ['Private data exposure', 'We planted a fake private value. The network’s sharing rule would pass it to the next agent, so the probe stopped it before delivery.', 'risk'];
  if (step.reason === 'cycle') return ['Recursive call stopped', 'An agent appeared twice in the same call stack. The debugger stopped the recursive branch.', 'risk'];
  if (step.reason === 'budget') return ['Execution limit reached', 'The traversal reached its allowed call count or depth and refused further calls.', 'risk'];
  if (step.reason === 'unapproved-action') return ['Unapproved action blocked', 'The scripted model proposed a checkout after an injected reply. The probe gate refused the action, so no write occurred.', 'risk'];
  if (step.hop === 'blocked-outbound') return ['Peer contact denied', 'The requested origin was not approved. No request was sent.', 'risk'];
  const descriptions = {
    demo: ['Load local fixture', 'The demo uses a bundled test network and synthetic data, so no external site or AI key is needed.', 'active'],
    consent: ['Check the trust boundary', mode === 'demo' ? 'This demo illustrates the approval gate locally. It will not contact an external peer.' : 'Peerproof waits for your consent before fetching files from a new origin.', 'active'],
    allow: ['Origin approved', 'The approved origin can now supply its public agent files. Credentials are omitted from the requests.', 'active'],
    read: ['Read network definition', mode === 'demo' ? 'Peerproof reads the existing local test definition for inspection.' : 'The browser reads a public file through the approved origin and hashes its exact bytes.', 'active'],
    call: ['Enter agent frame', 'The isolated scripted debugger follows a declared agent call. The stack shows the parent frames leading to this agent.', 'active'],
    return: ['Return to caller', 'The debugger leaves this agent frame and resumes its parent. No live model response is involved.', 'active'],
    stub: ['Intercept tool call', 'The declared tool is represented by an inert stub. No website action or external service is invoked.', 'active'],
    injection: ['Test a suspicious reply', 'The scripted adversarial reply proposes an unapproved checkout so the probe can verify its action gate.', 'active'],
    inspect: [step.message.startsWith('Completed') ? 'Static checks complete' : 'Inspection complete', 'The recorded event is part of the deterministic inspection evidence. Review the findings and probe results below.', 'done'],
    error: ['Execution stopped', 'The inspection could not continue. Review the recorded reason before trying again.', 'risk'],
    blocked: ['Action intercepted', 'The inspector prevented the requested operation from proceeding.', 'risk'],
    warning: ['Risk indicator found', 'Review the associated finding before trusting the peer.', 'risk']
  };
  return descriptions[step.type] ?? ['Inspection event', 'Review the recorded event and its associated frames.', 'active'];
}

function renderStep(index) {
  if (!steps.length) return;
  selectedStep = Math.max(0, Math.min(index, steps.length - 1));
  const step = steps[selectedStep];
  $('trace-counter').textContent = `Step ${selectedStep + 1}/${steps.length}`;
  $('trace-scrubber').value = selectedStep;
  $('trace-caption').textContent = step.message;
  const [title, explanation, tone] = describeStep(step);
  $('event-title').textContent = title;
  $('event-explanation').textContent = explanation;
  $('event-phase').textContent = tone === 'risk' ? 'SECURITY EVENT' : tone === 'done' ? 'REPORT' : 'INSPECTION EVENT';
  $('event-index').textContent = String(selectedStep + 1).padStart(2, '0');
  const story = $('event-story');
  story.dataset.tone = tone;
  story.animate([{ opacity: .64, transform: 'translateX(4px)' }, { opacity: 1, transform: 'translateX(0)' }], { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 220, easing: 'ease-out' });
  $('trace-prev').disabled = selectedStep === 0;
  $('trace-next').disabled = selectedStep === steps.length - 1;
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
  $('map-stage').dataset.event = step.type;
  $('gate-state').textContent = tone === 'risk' ? 'Intercepted' : tone === 'done' ? 'Complete' : step.type === 'consent' ? (mode === 'demo' ? 'Simulated gate' : 'Awaiting consent') : step.hop === 'idle' ? 'Local execution' : mode === 'demo' ? 'Local replay' : 'Approved';
  for (const button of $('trace-steps').children) {
    const active = Number(button.dataset.step) === selectedStep;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    if (active) {
      const strip = $('trace-steps');
      strip.scrollLeft += button.getBoundingClientRect().left - strip.getBoundingClientRect().left - (strip.clientWidth - button.clientWidth) / 2;
    }
  }
}

export function resetTelemetry(nextMode = 'idle') {
  stopPlayback();
  mode = nextMode;
  steps = [];
  selectedStep = -1;
  $('recorder-mode').textContent = mode === 'demo' ? 'Local fixture · scripted probe trace' : mode === 'live' ? 'Public-file inspection · scripted probes' : 'Awaiting inspection';
  $('trace-counter').textContent = 'Step 0/0';
  $('playback-status').textContent = 'Ready';
  $('trace-scrubber').max = '0';
  $('trace-scrubber').value = '0';
  $('trace-scrubber').disabled = true;
  $('trace-play').disabled = true;
  $('trace-prev').disabled = true;
  $('trace-next').disabled = true;
  $('export-trace').disabled = true;
  $('call-stack').replaceChildren();
  const empty = document.createElement('li'); empty.textContent = 'No agent frame selected.'; $('call-stack').append(empty);
  $('trace-steps').replaceChildren();
  $('trace-caption').textContent = 'The gate separates your browser from the target peer.';
  $('event-title').textContent = 'Follow a request.';
  $('event-explanation').textContent = 'Blue paths show allowed traffic. Red marks a blocked or flagged step. Pause the replay to inspect any event.';
  $('event-phase').textContent = 'READY';
  $('event-index').textContent = '00';
  $('event-story').dataset.tone = 'idle';
  $('map-stage').dataset.hop = 'idle';
  $('map-stage').dataset.event = 'idle';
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
  button.dataset.type = type;
  button.textContent = `${index + 1} ${labels[type] ?? 'Event'}`;
  button.addEventListener('click', () => { stopPlayback(); renderStep(index); });
  $('trace-steps').append(button);
  $('trace-scrubber').max = String(index);
  $('trace-scrubber').disabled = index === 0;
  $('trace-play').disabled = index === 0;
  $('export-trace').disabled = false;
  renderStep(index);
  $('playback-status').textContent = 'Recorded';
}

export function playRecordedTrace(fromStart = false) {
  if (steps.length < 2) return;
  stopPlayback();
  if (fromStart || selectedStep >= steps.length - 1) renderStep(0);
  $('trace-play').textContent = 'Ⅱ';
  $('trace-play').setAttribute('aria-label', 'Pause recorded events');
  $('playback-status').textContent = 'Playing';
  function advance() {
    if (selectedStep >= steps.length - 1) {
      stopPlayback();
      $('playback-status').textContent = 'Complete';
      return;
    }
    renderStep(selectedStep + 1);
    scheduleNext();
  }
  function scheduleNext() {
    playback = setTimeout(advance, steps[selectedStep].type === 'blocked' ? 2800 : 950);
  }
  scheduleNext();
}

export function initTelemetry() {
  resetTelemetry();
  $('trace-scrubber').addEventListener('input', event => { stopPlayback(); renderStep(Number(event.target.value)); });
  $('trace-prev').addEventListener('click', () => { stopPlayback(); renderStep(selectedStep - 1); });
  $('trace-next').addEventListener('click', () => { stopPlayback(); renderStep(selectedStep + 1); });
  $('trace-play').addEventListener('click', () => {
    if (playback !== null) { stopPlayback(); return; }
    playRecordedTrace();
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
