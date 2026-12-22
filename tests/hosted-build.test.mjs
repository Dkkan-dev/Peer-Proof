import assert from 'node:assert/strict';
import test from 'node:test';
import { hostedOrigin } from '../scripts/build-hosted.mjs';

test('hosted builds accept distinct HTTPS origin inputs without URL paths or credentials', () => {
  assert.equal(hostedOrigin('https://peerproof.pages.dev/'), 'https://peerproof.pages.dev');
  for (const value of ['http://example.com', 'https://localhost', 'https://127.0.0.1', 'https://example.com/peerproof', 'https://example.com:8080', 'https://user@example.com', 'https://example.com/?q=1']) {
    assert.throws(() => hostedOrigin(value), value);
  }
});
