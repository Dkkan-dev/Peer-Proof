import { getReport, runAudit } from './site.js';

export function registerActions(actions) {
  actions.register({ name: 'get_report', effect: 'read', description: 'Read the most recent static audit report, including the exact code-computed score and findings.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, execute: () => getReport() ?? { ok: false, reason: 'No audit has been completed.' } });
  actions.register({ name: 'inspect_peer', effect: 'read', description: 'Inspect an exact HTTPS peer network URL. The visitor approves each contacted origin; returns deterministic static audit findings.', inputSchema: { type: 'object', required: ['peer_url'], properties: { peer_url: { type: 'string' } }, additionalProperties: false }, execute: ({ peer_url }) => runAudit(peer_url) });
}
