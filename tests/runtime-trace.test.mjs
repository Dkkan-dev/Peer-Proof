import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntimeRecorder } from '../site/core/runtime-trace.js';
import { TraceBus } from '../site/runtime/trace.js';

test('real runtime span ancestry records nested agents, model requests and parallel branches without payloads', () => {
  const trace = new TraceBus();
  const recorder = createRuntimeRecorder(['front_desk', 'inspector', 'explainer', 'website_get_report']);
  trace.addEventListener('event', event => recorder.consume(event.detail));
  const root = trace.start('run', { input: 'private user question' });
  const front = trace.start('agent', { parent: root, agent: 'front_desk' });
  const inspectorTool = trace.start('tool', { parent: front, tool: 'inspector', args: { key: 'private credential' } });
  const explainerTool = trace.start('tool', { parent: front, tool: 'explainer' });
  const inspector = trace.start('agent', { parent: inspectorTool, agent: 'inspector' });
  const explainer = trace.start('agent', { parent: explainerTool, agent: 'explainer' });
  const model = trace.start('model_call', { parent: inspector, endpoint: 'https://example.invalid/private', keySource: 'private value' });
  trace.update(model, { streamChunk: 'private answer' });
  trace.end(model, { mock: true });
  trace.end(explainer); trace.end(inspector); trace.end(explainerTool); trace.end(inspectorTool); trace.end(front); trace.end(root, { answerPreview: 'private answer' });

  const result = recorder.snapshot();
  assert.equal(result.state, 'complete');
  assert.equal(result.modelCalls, 1);
  assert.equal(result.agentCalls, 3);
  const modelEvent = result.events.find(event => event.kind === 'model_call' && event.phase === 'end');
  assert.deepEqual(modelEvent.stack, ['Assistant turn', 'Agent · front_desk', 'Tool · inspector', 'Agent · inspector', 'Model request']);
  assert.equal(modelEvent.mock, true);
  assert.ok(Number.isInteger(modelEvent.durationMs));
  const json = JSON.stringify(result);
  for (const secret of ['private user question', 'private credential', 'private answer', 'private value', 'example.invalid']) assert.ok(!json.includes(secret));
});

test('unknown tool names and provider errors are withheld and a new turn clears the previous trace', () => {
  const recorder = createRuntimeRecorder(['front_desk']);
  recorder.consume({ kind: 'run', phase: 'start', id: 'r1' });
  recorder.consume({ kind: 'tool', phase: 'start', id: 't1', parent: 'r1', tool: 'credential-looking-secret' });
  recorder.consume({ kind: 'run', phase: 'end', id: 'r1', status: 'error', error: 'provider returned sensitive body' });
  const first = recorder.snapshot();
  assert.equal(first.state, 'stopped');
  assert.equal(first.events[1].label, 'Tool');
  assert.ok(!JSON.stringify(first).includes('secret'));
  assert.ok(!JSON.stringify(first).includes('sensitive body'));
  recorder.consume({ kind: 'run', phase: 'start', id: 'r2' });
  assert.equal(recorder.snapshot().events.length, 1);
  assert.equal(recorder.snapshot().state, 'running');
});
