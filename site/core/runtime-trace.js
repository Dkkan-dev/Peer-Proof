const SPAN_KINDS = new Set(['run', 'agent', 'model_call', 'tool', 'tool_call', 'remote_call', 'remote_fetch', 'rest_call', 'mcp_call']);
const NOTE_KINDS = new Set(['consent', 'composition_limit', 'composition_skip', 'sly_data_written', 'sly_data_accepted']);
const STATUSES = new Set(['running', 'ok', 'error', 'steered', 'cancelled']);
const MAX_EVENTS = 256;

const LABELS = {
  run: 'Assistant turn', agent: 'Agent', model_call: 'Model request', tool: 'Tool', tool_call: 'Sandbox tool',
  remote_call: 'Peer invocation', remote_fetch: 'Peer discovery', rest_call: 'REST action', mcp_call: 'MCP call',
  consent: 'Consent decision', composition_limit: 'Execution limit', composition_skip: 'Call skipped',
  sly_data_written: 'Private context written', sly_data_accepted: 'Private context accepted'
};

/** Capture the latest actual runtime turn by span ancestry. Only allowlisted
 * metadata is copied: no requests, answers, credentials, arguments or values.
 */
export function createRuntimeRecorder(knownNames = [], onChange = () => {}) {
  const names = new Set([...knownNames, 'render_cruse']);
  let root = null;
  let spans = new Map();
  let events = [];
  let truncated = false;
  let state = 'idle';
  let modelCalls = 0;
  let agentCalls = 0;

  function label(event) {
    const name = event.kind === 'agent' ? event.agent : event.kind === 'tool' ? event.tool : null;
    return name && names.has(name) ? `${LABELS[event.kind]} · ${name}` : LABELS[event.kind];
  }

  function stackFor(id) {
    const frames = [];
    const visited = new Set();
    while (id && spans.has(id) && !visited.has(id)) {
      visited.add(id);
      const frame = spans.get(id);
      frames.unshift(frame.label);
      id = frame.parent;
    }
    return frames;
  }

  function snapshot() {
    return { version: 1, source: 'assistant-runtime', state, modelCalls, agentCalls, truncated, events: structuredClone(events) };
  }

  function consume(event) {
    if (event.kind === 'run' && event.phase === 'start') {
      root = event.id;
      spans = new Map(); events = []; truncated = false; modelCalls = 0; agentCalls = 0; state = 'running';
    }
    if (!root || (!SPAN_KINDS.has(event.kind) && !NOTE_KINDS.has(event.kind))) return;
    const isStart = event.phase === 'start' && SPAN_KINDS.has(event.kind);
    const isEnd = event.phase === 'end' && SPAN_KINDS.has(event.kind);
    const isNote = NOTE_KINDS.has(event.kind);
    if (isStart) {
      if (event.id !== root && !spans.has(event.parent)) return;
      if (spans.size < MAX_EVENTS) spans.set(event.id, { parent: event.parent, label: label(event) });
      if (event.kind === 'model_call') modelCalls++;
      if (event.kind === 'agent') agentCalls++;
    } else if (isEnd) {
      if (!spans.has(event.id)) return;
      if (event.id === root) state = event.status === 'ok' ? 'complete' : 'stopped';
    } else if (!isNote || !spans.has(event.parent)) return;

    if (events.length < MAX_EVENTS) {
      const item = {
        sequence: events.length + 1, kind: event.kind, phase: isStart ? 'start' : isEnd ? 'end' : 'note',
        label: label(event), stack: stackFor(isNote ? event.parent : event.id),
        status: STATUSES.has(event.status) ? event.status : isNote ? 'observed' : 'unknown'
      };
      if (Number.isFinite(event.durationMs) && event.durationMs >= 0) item.durationMs = Math.round(event.durationMs);
      if (event.kind === 'model_call' && isEnd && typeof event.mock === 'boolean') item.mock = event.mock;
      if (event.kind === 'consent' && ['allowed', 'declined', 'approved', 'always'].includes(event.decision)) item.decision = event.decision;
      events.push(item);
    } else truncated = true;
    onChange(snapshot());
  }
  return { consume, snapshot };
}

export function mountRuntimeTrace(trace, knownNames) {
  const $ = id => document.getElementById(id);
  let selected = -1;
  let current;
  function showFrame(index) {
    if (!current?.events[index]) return;
    selected = index;
    const item = current.events[index];
    $('runtime-trace-stack').replaceChildren();
    for (const [depth, label] of item.stack.entries()) {
      const row = document.createElement('li'); row.textContent = `${String(depth).padStart(2, '0')}  ${label}`; $('runtime-trace-stack').append(row);
    }
    $('runtime-trace-caption').textContent = `${item.label} · ${item.phase} · ${item.status}${item.durationMs !== undefined ? ` · ${item.durationMs} ms` : ''}`;
    for (const button of $('runtime-events').querySelectorAll('button')) button.setAttribute('aria-pressed', String(Number(button.dataset.index) === index));
  }
  const recorder = createRuntimeRecorder(knownNames, snapshot => {
    const followLatest = !current || selected === current.events.length - 1 || snapshot.events.length <= current.events.length;
    current = snapshot;
    $('runtime-trace-status').textContent = snapshot.state === 'running' ? 'Running' : snapshot.state === 'complete' ? 'Complete' : 'Stopped';
    $('runtime-trace-status').className = `pill ${snapshot.state === 'complete' ? 'pass' : snapshot.state === 'stopped' ? 'fail' : 'neutral'}`;
    $('runtime-agent-count').textContent = snapshot.agentCalls;
    $('runtime-model-count').textContent = snapshot.modelCalls;
    $('runtime-event-count').textContent = snapshot.events.length + (snapshot.truncated ? '+' : '');
    $('runtime-export').disabled = !snapshot.events.length;
    const container = $('runtime-events');
    container.replaceChildren();
    for (const [index, item] of snapshot.events.entries()) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'runtime-event'; button.dataset.index = index;
      const sequence = document.createElement('code'); sequence.textContent = String(item.sequence).padStart(3, '0');
      const name = document.createElement('span'); name.textContent = item.label;
      const status = document.createElement('small'); status.textContent = item.phase === 'end' ? `${item.status}${item.mock === true ? ' · mock' : ''}${item.durationMs !== undefined ? ` · ${item.durationMs}ms` : ''}` : item.phase;
      button.append(sequence, name, status); button.addEventListener('click', () => showFrame(index)); container.append(button);
    }
    showFrame(followLatest ? snapshot.events.length - 1 : selected);
    if (followLatest) container.scrollTop = container.scrollHeight;
  });
  trace.addEventListener('event', event => recorder.consume(event.detail));
  $('runtime-export').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(recorder.snapshot(), null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'peerproof-assistant-trace.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  return recorder;
}
