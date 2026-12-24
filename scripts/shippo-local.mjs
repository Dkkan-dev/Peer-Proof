import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { filterSlyData } from '../site/runtime/kernel.js';
import { policy } from '../site/core/minimum.js';

const origin = 'http://127.0.0.1:8790';
const endpoint = 'https://api.goshippo.com/shipments/';
const nonce = randomBytes(24).toString('hex');
const contact = { name: 'Peerproof Test', phone: '4155550100', email: 'quote@example.invalid' };
const sender = { street1: '100 Larkin St', city: 'San Francisco', state: 'CA', zip: '94102', country: 'US', ...contact };
const required = ['city', 'state', 'zip', 'country'];
const optional = ['street1', 'name', 'phone', 'email'];
const full = [...required, ...optional];
const fixtures = [
  { street1: '630 W 5th St', city: 'Los Angeles', state: 'CA', zip: '90071', country: 'US', weight: '1' },
  { street1: '1000 4th Ave', city: 'Seattle', state: 'WA', zip: '98104', country: 'US', weight: '3' },
  { street1: '400 S State St', city: 'Chicago', state: 'IL', zip: '60605', country: 'US', weight: '1.5' },
  { street1: '10 Grand Army Plaza', city: 'Brooklyn', state: 'NY', zip: '11238', country: 'US', weight: '5' }
];
let running = false, status = 'Waiting for a Shippo test key.';

async function quote(key, fixture, keys) {
  const { weight, ...receiver } = fixture;
  const address_to = filterSlyData({ ...receiver, ...contact }, keys);
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(45000),
    headers: { Authorization: 'ShippoToken ' + key, 'Content-Type': 'application/json', 'Shippo-API-Version': '2018-02-08' },
    body: JSON.stringify({ address_from: sender, address_to,
      parcels: [{ length: '8', width: '6', height: '4', distance_unit: 'in', weight, mass_unit: 'lb' }], async: false })
  });
  const data = await response.json().catch(() => null);
  if ([401, 403, 429].includes(response.status)) throw Error('Shippo HTTP ' + response.status);
  if (!response.ok || !Array.isArray(data?.rates) || !data.rates.length) {
    return { success: false, httpStatus: response.status, fieldNames: Object.keys(address_to), shipmentStatus: data?.status ?? null };
  }
  if (data.test !== true) throw Error('Response did not confirm test mode.');
  const rates = data.rates.map(r => ({
    provider: r.provider, service: r.servicelevel?.token, currency: r.currency, amount: String(r.amount)
  }));
  if (rates.some(r => typeof r.provider !== 'string' || typeof r.service !== 'string' ||
    typeof r.currency !== 'string' || !/^\d+(\.\d+)?$/.test(r.amount))) {
    return { success: false, httpStatus: response.status, fieldNames: Object.keys(address_to), shipmentStatus: 'Malformed rate' };
  }
  rates.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return { success: true, test: data.test, id: data.object_id, fieldNames: Object.keys(address_to), rates };
}
const same = (a, b) => a.success && b.success && JSON.stringify(a.rates) === JSON.stringify(b.rates);

async function run(key) {
  const start = new Date().toISOString();
  const evidence = { experiment: 'Shippo independent test-mode shipping rates', started: start,
    endpoint, scope: 'Fixed public-building address fixtures with synthetic contact information. Keep city/state/postcode/country and parcel details fixed; test every subset of four optional recipient fields. Compare complete carrier/service/currency/price lists. Test mode only.',
    fields: full, discovery: fixtures.slice(0, 2), holdouts: fixtures.slice(2), trials: [], pairs: [] };
  try {
    const baseline = [];
    for (const fixture of evidence.discovery) {
      const result = await quote(key, fixture, full);
      baseline.push(result);
      if (!result.success) throw Error('The full-input test quotation did not return rates (HTTP ' + result.httpStatus + ').');
    }
    evidence.baseline = baseline;
    for (let mask = 0; mask < 2 ** optional.length; mask++) {
      const keys = [...required, ...optional.filter((_, index) => mask & (1 << index))];
      status = 'Testing recipient field subset ' + (mask + 1) + '/16.';
      const receipts = [];
      if (keys.length === full.length) receipts.push(...baseline);
      else for (const fixture of evidence.discovery) receipts.push(await quote(key, fixture, keys));
      evidence.trials.push({ keys, receipts, matches: receipts.every((result, index) => same(result, baseline[index])) });
    }
    const best = evidence.trials.filter(t => t.matches).sort((a, b) => a.keys.length - b.keys.length)[0];
    if (!best) throw Error('No stable discovery policy.');
    evidence.policy = policy(best.keys);
    for (const fixture of evidence.holdouts) {
      status = 'Verifying holdout routes.';
      const baseline = await quote(key, fixture, full);
      const protectedRate = await quote(key, fixture, best.keys);
      evidence.pairs.push({ fixture, baseline, protected: protectedRate, match: same(baseline, protectedRate) });
    }
    evidence.summary = { cases: fixtures.length, discoveryPolicies: 16, fieldsBefore: full.length,
      fieldsAfter: best.keys.length, holdoutMatches: evidence.pairs.filter(pair => pair.match).length, holdoutCount: evidence.pairs.length };
    status = 'Finished. ' + JSON.stringify(evidence.summary);
  } catch (error) {
    status = error.message;
    evidence.error = status;
  } finally {
    evidence.finished = new Date().toISOString();
    const name = 'shippo-independent-' + start.replaceAll(':', '-').replaceAll('.', '-') + '.json';
    await writeFile(new URL('../evidence/' + name, import.meta.url), JSON.stringify(evidence, null, 2) + '\n');
    status += ' Evidence saved: ' + name;
    console.log(status);
  }
}

function page(message) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Peerproof independent Shippo test</title><style>body{font:16px system-ui;max-width:640px;margin:40px auto;padding:0 20px;color:#182536}p{line-height:1.6}input{display:block;margin:8px 0;padding:12px;width:100%;box-sizing:border-box}button{padding:10px 16px;font:inherit}</style>
<h1>Independent Shippo quotation experiment</h1><p>Enter a Shippo API test key beginning with shippo_test_. This local helper compares shipping rates for four public-building address fixtures with fictional name, email and phone values. It requests test quotations only.</p>
<p><strong>Status:</strong> ${message.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</p>
<form action="/run" method="post"><input type="hidden" name="nonce" value="${nonce}"><label>Test key<input type="password" name="key" required autocomplete="off"></label><button>Run test quotations</button></form><p><a href="/">Refresh status</a></p></html>`;
}
function send(res, code, message) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" });
  res.end(page(message));
}
createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:8790') return send(res, 403, 'Invalid host.');
    if (req.method === 'GET' && req.url === '/') return send(res, 200, status);
    if (req.method !== 'POST' || req.url !== '/run' || (req.headers.origin && ![origin, 'null'].includes(req.headers.origin))) return send(res, 403, 'Invalid request.');
    if (running) return send(res, 409, 'A test is already running.');
    let body = '';
    for await (const chunk of req) { body += chunk; if (body.length > 5000) throw Error('Form too large'); }
    const form = new URLSearchParams(body);
    if (form.get('nonce') !== nonce) return send(res, 403, 'Please refresh this local page.');
    const key = form.get('key')?.trim();
    if (!key?.startsWith('shippo_test_')) return send(res, 400, 'Use a test key beginning with shippo_test_.');
    running = true;
    status = 'Requesting full-information rates.';
    send(res, 200, status);
    try { await run(key); } finally { running = false; }
  } catch { if (!res.headersSent) send(res, 400, 'Request failed.'); }
}).listen(8790, '127.0.0.1', () => console.log('Open ' + origin + '/'));
