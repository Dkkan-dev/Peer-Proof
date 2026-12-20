import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePeerUrl, resolvePeerNetwork, fetchPeerJson } from '../site/core/peer-fetch.js';

test('only HTTPS public DNS hostnames without credentials or query parameters are accepted', () => {
  for (const url of ['http://example.com/a', 'https://localhost/a', 'https://127.1/a',
    'https://0x7f000001/a', 'https://[::1]/a', 'https://192.168.1.1/a', 'https://router.local/a',
    'https://user:secret@example.com/a', 'https://example.com/a?key=secret']) {
    assert.throws(() => validatePeerUrl(url));
  }
  assert.equal(validatePeerUrl('https://example.com/agents/a').origin, 'https://example.com');
});

test('network resolution preserves the exact name and folder', () => {
  assert.deepEqual(resolvePeerNetwork('https://example.com/agents/transit'), {
    name: 'transit', manifestUrl: 'https://example.com/agents/agent-manifest.json'
  });
  assert.throws(() => resolvePeerNetwork('https://example.com/agents/'));
});

test('no network request happens without consent', async () => {
  await assert.rejects(fetchPeerJson('https://example.com/a', {
    approvedOrigins: new Set(), fetchImpl: () => assert.fail('Unexpected request')
  }), /Consent required/);
});

test('approved reads omit credentials and hash exact bytes', async () => {
  const result = await fetchPeerJson('https://example.com/a', {
    approvedOrigins: new Set(['https://example.com']),
    fetchImpl: (_, options) => {
      assert.equal(options.credentials, 'omit');
      assert.equal(options.redirect, 'manual');
      return new Response('{}');
    }
  });
  assert.deepEqual(result.data, {});
  assert.equal(result.sha256, '44136fa355b3678a1146ad16f7e8649e94fb4fc21fe77e8310c060f61caaff8a');
});

test('redirects and oversized streamed bodies fail closed', async () => {
  const approvedOrigins = new Set(['https://example.com']);
  await assert.rejects(fetchPeerJson('https://example.com/a', {
    approvedOrigins, fetchImpl: () => new Response(null, { status: 302 })
  }), /Redirect refused/);
  await assert.rejects(fetchPeerJson('https://example.com/a', {
    approvedOrigins, fetchImpl: () => new Response(new Uint8Array(256 * 1024 + 1))
  }), /exceeds 256 KB/);
});
