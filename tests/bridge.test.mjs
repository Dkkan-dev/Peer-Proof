import assert from 'node:assert/strict';
import test from 'node:test';
import { publicChecklistAction } from '../site/core/public-checklist.js';
import { registerActions } from '../site/bridge/bridge-actions.js';

test('bridge exposes only the public read checklist to the local caller origins', () => {
  const actions = [];
  registerActions({ register: action => actions.push(action) });
  assert.equal(actions.length, 1);
  const [action] = actions;
  assert.equal(action.name, 'get_security_checklist');
  assert.equal(action.effect, 'read');
  assert.equal(action.availability, 'bridge');
  assert.deepEqual(action.callerOrigins, ['http://127.0.0.1:8081', 'http://localhost:8081']);
  const result = action.execute();
  assert.equal(result.checks.length, 13);
  assert.deepEqual(result, publicChecklistAction().execute());
  assert.ok(result.checks.every(check => Object.keys(check).sort().join(',') === 'id,severity,title'));
  assert.equal(publicChecklistAction().availability, undefined);
});
