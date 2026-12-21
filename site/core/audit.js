import { fetchPeerJson, resolvePeerNetwork, validatePeerUrl } from './peer-fetch.js';
import { inspectPeer } from './inspect.js';
import { runProbes } from './probes.js';

export async function auditPeer(peerUrl, { consent, onEvent = () => {}, fetchImpl } = {}) {
  const { name, manifestUrl } = resolvePeerNetwork(peerUrl);
  const approvedOrigins = new Set();
  const files = [];
  async function read(value, role) {
    const url = validatePeerUrl(value);
    if (!approvedOrigins.has(url.origin)) {
      onEvent({ type: 'consent', message: `Approval requested for ${url.origin}` });
      if (!await consent(url.origin, role)) throw new Error(`Origin denied: ${url.origin}`);
      approvedOrigins.add(url.origin);
      onEvent({ type: 'allow', message: `Approved ${url.origin}` });
    }
    const file = await fetchPeerJson(url.href, { approvedOrigins, fetchImpl });
    files.push({ role, url: file.url, sha256: file.sha256 });
    onEvent({ type: 'read', message: `Read ${role}: ${url.pathname}` });
    return file.data;
  }
  const manifest = await read(manifestUrl, 'manifest');
  const matches = Array.isArray(manifest?.networks) ? manifest.networks.filter(entry => entry?.name === name) : [];
  if (matches.length !== 1 || typeof matches[0].hocon !== 'string') throw new Error(`Manifest does not define exactly one network named ${name}.`);
  const network = await read(new URL(matches[0].hocon, manifestUrl).href, 'network');
  const links = await read(new URL('links.json', manifestUrl).href, 'links');
  const report = inspectPeer({ manifest, network, links, name });
  onEvent({ type: 'inspect', message: `Completed ${report.findings.length} static checks` });
  const probes = await runProbes({ manifest, network, name });
  return { peerUrl, name, files, ...report, probes };
}
