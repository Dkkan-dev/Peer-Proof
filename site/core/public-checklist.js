import { inspectPeer } from './inspect.js';
import { deployment } from './deployment.js';

export function publicChecklistAction({ bridge = false } = {}) {
  return {
    name: 'get_security_checklist',
    effect: 'read',
    description: 'Read Peerproof public security check names, severity and audit scope.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    ...(bridge ? { availability: 'bridge', callerOrigins: [...deployment.callerOrigins] } : {}),
    execute: () => ({
      product: 'Peerproof',
      scope: 'Public declarative network inspection and bounded synthetic probes',
      checks: inspectPeer({ manifest: {}, network: {}, links: {}, name: '' }).findings.map(({ id, title, severity }) => ({ id, title, severity })),
      limitations: 'Heuristic checks and scripted probes provide evidence. No live peer model behavior, visitor reports, credentials or guarantees of safety are included.'
    })
  };
}
