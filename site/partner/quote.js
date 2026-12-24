import { deployment, isDeploymentOrigin } from '../core/deployment.js';
import { receiveProtectedQuotes } from '../core/protected-quote.js';

window.addEventListener('message', event => {
  if (event.source !== parent || !isDeploymentOrigin({ origin: event.origin }, deployment.peerOrigin)) return;
  const { type, task, inputs } = event.data ?? {};
  if (type !== 'peerproof:quote') return;
  const receipt = receiveProtectedQuotes(task, inputs);
  if (receipt) parent.postMessage({ type: 'peerproof:receipt', ...receipt }, event.origin);
});
