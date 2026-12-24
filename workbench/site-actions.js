import { getLatestReport } from './workbench.js';
import { exampleAction } from './public-examples.js';
export function registerActions(actions) {
  actions.register(exampleAction());
  actions.register({ name: 'latest_policy', effect: 'read', description: 'Read the current page-local report summary and verified downstream rule, if one exists.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, execute: getLatestReport });
}
