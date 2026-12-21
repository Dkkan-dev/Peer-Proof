import { boot } from '../runtime/index.js';
import { mountRuntimeTrace } from '../core/runtime-trace.js';

const $ = id => document.getElementById(id);
try {
  if (!['127.0.0.1', 'localhost'].includes(location.hostname) || location.port !== '8081') {
    throw new Error('The local partner lab requires port 8081.');
  }
  const { trace } = await boot('#agent-app', {
    originUrl: new URL('./', import.meta.url).href,
    sandboxWorkerUrl: new URL('../runtime/sandbox-worker.js', import.meta.url).href
  });
  mountRuntimeTrace(trace, ['reviewer', 'front_desk', 'website_get_security_checklist']);
  $('partner-status').textContent = 'Ready. Connect your model in AI model settings, then send the checklist request.';
  $('partner-prompt').disabled = false;
  $('partner-prompt').addEventListener('click', () => {
    const input = document.querySelector('#agent-app .ns-input');
    if (!input) return;
    input.value = 'Ask Peerproof for its public security checklist.';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  });
} catch (error) {
  $('partner-status').textContent = 'The partner network could not start. Use the local servers described in the README.';
  console.error(error);
}
