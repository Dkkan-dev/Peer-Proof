const MAX_BYTES = 256 * 1024;
const TIMEOUT_MS = 10_000;

export function validatePeerUrl(value) {
  const url = new URL(value);
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (url.protocol !== 'https:' || url.username || url.password) {
    throw new Error('Use an HTTPS URL without credentials.');
  }
  if (!host.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':') ||
      /(^|\.)(localhost|local|internal|home\.arpa|lan|invalid|test)$/.test(host)) {
    throw new Error('Use a public DNS hostname. Local addresses and IP literals are blocked.');
  }
  if (url.search || url.hash) {
    throw new Error('Remove query parameters and fragments from the peer URL.');
  }
  return url;
}

export function resolvePeerNetwork(value) {
  const url = validatePeerUrl(value);
  const match = url.pathname.match(/^(.*\/)([^/]+)$/);
  if (!match) throw new Error('Enter an exact named peer network URL.');
  const name = decodeURIComponent(match[2]);
  if (!name || /[\\/\s]/.test(name)) throw new Error('Invalid network name.');
  return { name, manifestUrl: new URL('agent-manifest.json', new URL(match[1], url)).href };
}

export async function fetchPeerJson(value, { approvedOrigins, fetchImpl = fetch } = {}) {
  const url = validatePeerUrl(value);
  if (!approvedOrigins?.has(url.origin)) throw new Error(`Consent required for ${url.origin}.`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetchImpl(url.href, {
      method: 'GET', mode: 'cors', credentials: 'omit', redirect: 'manual',
      referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal
    });
    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
      throw new Error('Redirect refused. Request the final URL with new consent.');
    }
    if (!response.ok) throw new Error(`Peer returned HTTP ${response.status}.`);
    if (Number(response.headers.get('content-length')) > MAX_BYTES) {
      throw new Error('Peer file exceeds 256 KB.');
    }
    if (!response.body) throw new Error('Peer response has no body.');
    const reader = response.body.getReader();
    const chunks = [];
    let length = 0;
    while (true) {
      const { done, value: chunk } = await reader.read();
      if (done) break;
      length += chunk.byteLength;
      if (length > MAX_BYTES) {
        controller.abort();
        throw new Error('Peer file exceeds 256 KB.');
      }
      chunks.push(chunk);
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    return { url: url.href, sha256, data: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) };
  } finally {
    clearTimeout(timer);
  }
}
