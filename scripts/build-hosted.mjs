import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePeerUrl } from '../site/core/peer-fetch.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'site');

export function hostedOrigin(value) {
  const url = validatePeerUrl(value);
  if (url.pathname !== '/' || url.port) throw new Error('Enter an HTTPS origin without a path or port.');
  return url.origin;
}

async function patch(file, transform) {
  const contents = await readFile(file, 'utf8');
  await writeFile(file, transform(contents));
}

function headers(network, partnerOrigin = '') {
  const frameSrc = partnerOrigin ? " frame-src 'self' " + partnerOrigin + ';' : '';
  const csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' https:; img-src 'self' data:; object-src 'none'; base-uri 'none';" + frameSrc;
  return [
    '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: no-referrer', '  Content-Security-Policy: ' + csp,
    '/', '  X-Frame-Options: DENY', '/index.html', '  X-Frame-Options: DENY',
    ...['/agent-manifest.json', '/' + network + '.network.json', '/links.json', '/agent-mcp.json', '/.well-known/*'].flatMap(file => [file, '  Access-Control-Allow-Origin: *']),
    '/runtime/sandbox-worker.js', '  ! Content-Security-Policy', "  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'",
    '/runtime/*.mjs', '  Content-Type: application/javascript; charset=utf-8',
    '/core/probe-worker.js', "  Content-Security-Policy: connect-src 'none'; worker-src 'none'", ''
  ].join('\n');
}

export async function buildHosted(peerValue, partnerValue) {
  const peerOrigin = hostedOrigin(peerValue);
  const partnerOrigin = hostedOrigin(partnerValue);
  if (peerOrigin === partnerOrigin) throw new Error('Peerproof and the partner must use separate origins.');
  await mkdir(path.join(root, 'dist'), { recursive: true });
  const output = await mkdtemp(path.join(root, 'dist', 'hosted-'));
  const peer = path.join(output, 'peerproof');
  const partner = path.join(output, 'partner');
  await cp(source, peer, { recursive: true, filter: file => file !== path.join(source, 'partner') });
  await cp(path.join(source, 'partner'), partner, { recursive: true });
  await cp(path.join(source, 'runtime'), path.join(partner, 'runtime'), { recursive: true });
  await mkdir(path.join(partner, 'core'));
  await cp(path.join(source, 'core', 'runtime-trace.js'), path.join(partner, 'core', 'runtime-trace.js'));
  await cp(path.join(source, 'styles.css'), path.join(partner, 'styles.css'));
  await cp(path.join(source, 'core', 'quote.js'), path.join(partner, 'core', 'quote.js'));
  await cp(path.join(source, 'core', 'protected-quote.js'), path.join(partner, 'core', 'protected-quote.js'));
  await patch(path.join(partner, 'quote.js'), content => content.replaceAll('../core/', './core/'));
  const config = { peerOrigin, partnerOrigin, partnerPath: '/', local: false, callerOrigins: [partnerOrigin] };
  const configSource = await readFile(path.join(source, 'core', 'deployment.js'), 'utf8');
  const configModule = configSource.replace(/export const deployment = \{[\s\S]*?\n\};/, 'export const deployment = ' + JSON.stringify(config, null, 2) + ';');
  for (const folder of [peer, partner]) {
    await writeFile(path.join(folder, 'core', 'deployment.js'), configModule);
  }
  for (const file of ['reviewer.hocon', 'reviewer.network.json', 'agent-manifest.json']) {
    await patch(path.join(partner, file), content => content.replaceAll('http://127.0.0.1:8080', peerOrigin));
  }
  await patch(path.join(partner, 'partner.js'), content => content.replaceAll('../runtime/', './runtime/').replaceAll('../core/', './core/'));
  await patch(path.join(partner, 'index.html'), content => content.replace('../styles.css', './styles.css'));
  await writeFile(path.join(peer, '_headers'), headers('peerproof', partnerOrigin));
  await writeFile(path.join(partner, '_headers'), headers('reviewer', peerOrigin));
  return { peer, partner, peerOrigin, partnerOrigin };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [peer, partner] = process.argv.slice(2);
    if (!peer || !partner) throw new Error('Usage: node scripts/build-hosted.mjs https://peerproof.pages.dev https://peerproof-partner.pages.dev');
    const result = await buildHosted(peer, partner);
    console.log('Peerproof: ' + result.peer);
    console.log('Partner:   ' + result.partner);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
