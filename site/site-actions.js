import { labActions } from './core/assistant-lab.js';
import { summarise } from './core/minimum.js';
import { getReport, runAudit } from './site.js';

import { publicChecklistAction } from './core/public-checklist.js';

export function registerActions(actions) {
  labActions(actions);
  actions.register(publicChecklistAction());
  actions.register({
    name: 'minimum_fields', effect: 'read',
    description: 'Test all field subsets for the selected synthetic playground task. No network requests.',
    inputSchema: { type: 'object', required: ['task'], properties: { task: { type: 'string', enum: ['standard','insured','travel','hotel','shopping','appointments','recruitment'] } }, additionalProperties: false },
    execute: ({ task }) => summarise(task)
  });
  actions.register({ name: 'get_report', effect: 'read', description: 'Read the most recent audit report, including the exact static score, findings, and scripted sandbox probe trace.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, execute: () => getReport() ?? { ok: false, reason: 'No audit has been completed.' } });
  actions.register({ name: 'inspect_peer', effect: 'read', description: 'Inspect an exact HTTPS peer network URL. The visitor approves each contacted origin; returns deterministic static findings and scripted sandbox probe results.', inputSchema: { type: 'object', required: ['peer_url'], properties: { peer_url: { type: 'string' } }, additionalProperties: false }, execute: ({ peer_url }) => runAudit(peer_url) });
}
