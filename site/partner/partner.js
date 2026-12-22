import { boot } from '../runtime/index.js';
import { deployment, isDeploymentOrigin } from '../core/deployment.js';
import { mountRuntimeTrace } from '../core/runtime-trace.js';

const $ = id => document.getElementById(id);
try {
  if (!isDeploymentOrigin(location, deployment.partnerOrigin)) {
    throw new Error('This page must be opened on its configured partner origin.');
  }
  $('partner-peer-link').href = deployment.peerOrigin + '/';
  $('partner-destination').textContent = 'Destination: ' + deployment.peerOrigin + '/peerproof. Connect a model provider to send a request.';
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
  $('partner-status').textContent = 'The partner network could not start. Open the configured partner site or check the deployment.';
  console.error(error);
}
