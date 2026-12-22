import { deployment, isDeploymentOrigin } from '../core/deployment.js';
import { quote } from '../core/quote.js';

window.addEventListener('message', event => {
  if (event.source !== parent || !isDeploymentOrigin({ origin: event.origin }, deployment.peerOrigin)) return;
  const { type, task, inputs } = event.data ?? {};
  if (type !== 'peerproof:quote' || !['standard','insured'].includes(task) ||
      !Array.isArray(inputs) || inputs.length !== 6) return;
  const cents = inputs.map(data => quote(data)?.[task] ?? null);
  parent.postMessage({ type: 'peerproof:receipt', cents }, event.origin);
});
