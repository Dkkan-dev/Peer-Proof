import { publicChecklistAction } from '../core/public-checklist.js';

export function registerActions(actions) {
  actions.register(publicChecklistAction({ bridge: true }));
}
