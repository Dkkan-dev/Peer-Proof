import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { writeFile, mkdir } from 'node:fs/promises';
import { filterSlyData } from '../site/runtime/kernel.js';
import { policy } from '../site/core/minimum.js';

const origin = 'http://127.0.0.1:8789';
const callback = 'https://oauth.pstmn.io/v1/callback';
const endpoint = 'https://api.easyparcel.com/open_api/2026-09/shipment/quotations';
let pending, token, running = false, outcome = 'Waiting for authorization.';
const formNonce = randomBytes(24).toString('hex');

const required = ['from_postcode', 'from_country', 'to_postcode', 'to_country', 'weight'];
const groups = [
  ['from_state', 'to_state'],
  ['width', 'length', 'height'],
  ['parcel_value', 'parcel_value_currency_code']
];
const full = [...required, ...groups.flat()];
const fixtures = [
  ['10150', 'MY-07', '11950', 'MY-07', 1.5, 5, 5, 5, 50],
  ['11950', 'MY-07', '55100', 'MY-14', 0.5, 10, 15, 10, 100],
  ['50000', 'MY-14', '80000', 'MY-01', 2, 35, 40, 20, 150],
  ['80000', 'MY-01', '10150', 'MY-07', 1, 10, 12, 10, 25],
  ['55100', 'MY-14', '50000', 'MY-14', 3.5, 20, 25, 10, 200],
  ['11950', 'MY-07', '80000', 'MY-01', 1, 40, 40, 30, 75]
].map(([from_postcode, from_state, to_postcode, to_state, weight, width, length, height, parcel_value]) => ({
  from_postcode, from_state, from_country: 'MY', to_postcode, to_state, to_country: 'MY',
  weight, width, length, height, parcel_value, parcel_value_currency_code: 'MYR'
}));

function project(input, keys) {
  const filtered = filterSlyData(input, keys);
  const { from_postcode, from_country, from_state, to_postcode, to_country, to_state, ...parcel } = filtered;
  return { sender: { postcode: from_postcode, country: from_country, subdivision_code: from_state },
    receiver: { postcode: to_postcode, country: to_country, subdivision_code: to_state }, ...parcel };
}
function receipt(item) {
  if (item?.status !== 'success' || !Array.isArray(item.quotations) || !item.quotations.length) {
    return { success: false, status: item?.status === 'error' ? 'error' : 'no usable quotes' };
  }
  const quotes = item.quotations.map(q => ({
    courier: q.courier?.courier_id, service: q.courier?.service_id,
    currency: q.pricing?.currency, price: q.pricing?.total_amount
  }));
  if (quotes.some(q => typeof q.courier !== 'string' || typeof q.service !== 'string' ||
    typeof q.currency !== 'string' || !Number.isFinite(q.price))) return { success: false, status: 'invalid quotation' };
  quotes.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return { success: true, quotes, echoedInput: item.input };
}
async function quoteBatch(requests) {
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(90000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ shipment: requests, api_rate_on: true, auto_apply_coupon: false })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Array.isArray(data?.data) || data.data.length !== requests.length) {
    throw Error('Quotation request failed (HTTP ' + response.status + ').');
  }
  return { requestId: typeof data.request_id === 'string' ? data.request_id : null, items: data.data.map(receipt) };
}
const same = (a, b) => a.success && b.success && JSON.stringify(a.quotes) === JSON.stringify(b.quotes);

async function experiment() {
  const start = new Date().toISOString();
  const discovery = fixtures.slice(0, 3), holdout = fixtures.slice(3);
  const candidates = Array.from({ length: 8 }, (_, mask) => [
    ...required, ...groups.filter((_, i) => mask & (1 << i)).flat()
  ]);
  const fullResponse = await quoteBatch([project(discovery[0], full)]);
  if (!fullResponse.items[0].success) throw Error('The full-field smoke quote did not return usable prices.');
  const discoveryInputs = candidates.flatMap(keys => discovery.map(row => project(row, keys)));
  const result = await quoteBatch(discoveryInputs);
  const baseline = result.items.slice(-discovery.length);
  if (!baseline.every(row => row.success)) throw Error('A full-field discovery quote failed.');
  const trials = candidates.map((keys, i) => {
    const receipts = result.items.slice(i * discovery.length, (i + 1) * discovery.length);
    return { keys, receipts, matches: receipts.every((row, j) => same(row, baseline[j])) };
  });
  const best = trials.filter(t => t.matches).sort((a, b) => a.keys.length - b.keys.length)[0];
  if (!best) throw Error('No candidate matched the full-field baseline.');
  const holdoutInputs = holdout.flatMap(row => [project(row, full), project(row, best.keys)]);
  const verification = await quoteBatch(holdoutInputs);
  const pairs = holdout.map((_, i) => ({
    baseline: verification.items[2 * i], protected: verification.items[2 * i + 1],
    match: same(verification.items[2 * i], verification.items[2 * i + 1])
  }));
  const report = {
    experiment: 'EasyParcel independent sandbox quote validation',
    scope: 'Malaysia synthetic parcels; external provider test prices; exhaustive subsets of three documented optional field groups, five required fields fixed; compare service, currency and total quoted price.',
    started: start, endpoint, fields: full, optionalGroups: groups, discoveryFixtures: discovery,
    holdoutFixtures: holdout, requestIds: [fullResponse.requestId, result.requestId, verification.requestId],
    trials, policy: policy(best.keys), retainedFields: best.keys, pairs,
    summary: { discoveryCases: discovery.length, testedPolicies: trials.length,
      fieldsBefore: full.length, fieldsAfter: best.keys.length,
      holdoutMatches: pairs.filter(p => p.match).length, holdoutCases: pairs.length },
    finished: new Date().toISOString()
  };
  const folder = new URL('../evidence/', import.meta.url);
  await mkdir(folder, { recursive: true });
  const file = 'easyparcel-independent-' + start.replaceAll(':', '-').replaceAll('.', '-') + '.json';
  await writeFile(new URL(file, folder), JSON.stringify(report, null, 2) + '\n');
  outcome = 'Finished. ' + JSON.stringify(report.summary) + '. Saved evidence/' + file;
  console.log(outcome);
}

function page(status) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Peerproof local EasyParcel test</title><style>body{max-width:700px;margin:40px auto;padding:0 20px;font:16px system-ui;color:#17253a}h1{font-size:29px}label{display:block;margin-top:14px}input{display:block;width:100%;box-sizing:border-box;padding:10px;font:inherit;margin:4px 0}button{margin:16px 0;padding:10px 18px;font:inherit;cursor:pointer}fieldset{margin:20px 0;padding:18px}p{line-height:1.6}</style>
<h1>Independent EasyParcel quotation test</h1><p>This page runs on your computer. Use a Sandbox account. It retrieves quotations for six synthetic Malaysian parcels and compares prices after removing optional fields. It never places an order.</p>
<p><strong>Status</strong> ${status.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</p>
${pending?.authUrl ? '<p><a href="' + pending.authUrl.replaceAll('&','&amp;').replaceAll('"','&quot;') + '" target="_blank" rel="noopener noreferrer">Open EasyParcel authorization</a></p>' : ''}
<fieldset><legend>Connect the app you registered</legend><form method="post" action="/authorize"><input type="hidden" name="form_nonce" value="${formNonce}"><label>Client ID<input name="client_id" required autocomplete="off"></label><label>Client Secret<input name="client_secret" type="password" required autocomplete="off"></label><button>Prepare authorization link</button></form><p>Choose your Sandbox account. After approving, copy the complete resulting Postman callback address from your browser address bar, return here and paste it below.</p>
<form method="post" action="/complete"><input type="hidden" name="form_nonce" value="${formNonce}"><label>Callback address<input name="url" type="password" placeholder="https://oauth.pstmn.io/v1/callback?code=â€¦" required autocomplete="off"></label><button>Connect and run quotes</button></form></fieldset>
<fieldset><legend>Already have a Sandbox access token?</legend><form method="post" action="/token"><input type="hidden" name="form_nonce" value="${formNonce}"><label>OAuth access token<input name="token" type="password" required autocomplete="off"></label><button>Run quotation experiment</button></form></fieldset><p><a href="/">Refresh status</a></p></html>`;
}
function send(res, status, content) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://api.easyparcel.com https://developer.easyparcel.com https://oauth.pstmn.io; frame-ancestors 'none'; base-uri 'none'" });
  res.end(content);
}
async function form(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 12000) throw Error('Form too large.');
  }
  return new URLSearchParams(body);
}
async function run(res) {
  if (running) return send(res, 409, page('Experiment is already running.'));
  running = true;
  outcome = 'Running quotation experiment. Refresh this page for progress.';
  send(res, 200, page(outcome));
  try { await experiment(); }
  catch (err) { outcome = err.message; console.log('Experiment failed: ' + outcome); }
  finally { token = null; pending = null; running = false; }
}
createServer(async (req, res) => {
  try {
    if (req.headers.host !== '127.0.0.1:8789') return send(res, 403, page('Invalid host.'));
    if (req.method === 'GET' && req.url === '/') return send(res, 200, page(outcome));
    if (req.method !== 'POST' || (req.headers.origin && ![origin, 'null'].includes(req.headers.origin))) return send(res, 403, page('Invalid request origin.'));
    if (running) return send(res, 409, page('Experiment is already running.'));
    const body = await form(req);
    if (body.get('form_nonce') !== formNonce) return send(res, 403, page('Stale form. Refresh the local page and try again.'));
    if (req.url === '/authorize') {
      const id = body.get('client_id')?.trim(), secret = body.get('client_secret')?.trim();
      if (!id || !secret) return send(res, 400, page('Both app credentials are required.'));
      const state = randomBytes(24).toString('hex');
      pending = { id, secret, state };
      const auth = new URL('https://developer.easyparcel.com/oauth/login');
      auth.search = new URLSearchParams({ client_id: id, redirect_uri: callback, state }).toString();
      pending.authUrl = auth.href;
      outcome = 'App credentials accepted locally. Open the EasyParcel authorization link above.';
      return send(res, 200, page(outcome));
    }
    if (req.url === '/complete') {
      if (!pending) return send(res, 400, page('Authorize the app first.'));
      const url = new URL(body.get('url'));
      if (url.origin + url.pathname !== callback || url.searchParams.get('state') !== pending.state || !url.searchParams.get('code')) {
        return send(res, 400, page('Callback does not match this authorization. Copy the complete callback address.'));
      }
      const response = await fetch('https://api.easyparcel.com/oauth/token', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
        headers: { Authorization: 'Basic ' + Buffer.from(pending.id + ':' + pending.secret).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'authorization_code', redirect_uri: callback, code: url.searchParams.get('code'), state: pending.state })
      });
      const data = await response.json().catch(() => null);
      pending = null;
      if (!response.ok || !data?.access_token) return send(res, 400, page('Token exchange failed (HTTP ' + response.status + '). Authorize again.'));
      token = data.access_token;
      return run(res);
    }
    if (req.url === '/token') {
      token = body.get('token')?.trim();
      if (!token) return send(res, 400, page('An access token is required.'));
      return run(res);
    }
    return send(res, 404, page('Page not found.'));
  } catch { return send(res, 400, page('Request failed. Check the callback or credentials and try again.')); }
}).listen(8789, '127.0.0.1', () => console.log('Open ' + origin + '/'));
