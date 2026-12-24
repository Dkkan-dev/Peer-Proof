import { checkSchema, validateData, cloneData, plain } from '../runtime/actions.js';
import { filterSlyData, allowedDownstreamSly } from '../runtime/kernel.js';
import { ActionBridgeClient, sameOriginAsset } from '../runtime/action-transport.js';
import { validatePeerUrl, fetchPeerJson } from './peer-fetch.js';

const limit = 64;
export function downstreamRule(keys) {
  return { allow: { to_downstream: { sly_data: keys } } };
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (plain(value)) return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
const same = (left, right) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));

export function readOnlyActions(catalog) {
  if (!Array.isArray(catalog) || catalog.length > 100) throw Error('Invalid action catalog.');
  const names = new Set();
  for (const action of catalog) {
    if (!action?.name || typeof action.name !== 'string' || names.has(action.name)) throw Error('Invalid or duplicate action name.');
    names.add(action.name);
  }
  return catalog.filter(action => action.effect === 'read' && action.availability === 'bridge');
}

export async function openReadOnlyPeer(root, signal) {
  const url = validatePeerUrl(root);
  if (!url.pathname.endsWith('/')) throw Error('Enter a site root URL ending in /.');
  const manifestUrl = new URL('agent-manifest.json', url).href;
  const manifest = await fetchPeerJson(manifestUrl, { approvedOrigins: new Set([url.origin]) });
  if (manifest.data.actions?.version !== 1 || typeof manifest.data.actions.bridge !== 'string') throw Error('This site has no supported action bridge.');
  const client = new ActionBridgeClient(sameOriginAsset(url.href.replace(/\/$/, ''), manifest.data.actions.bridge), manifest.data.brand);
  const cancel = () => client.dispose();
  signal?.addEventListener('abort', cancel, { once: true });
  try {
    await client.connect(false, signal);
    const catalog = await client.request('catalog');
    const actions = readOnlyActions(catalog);
    const excluded = catalog.filter(item => !actions.includes(item)).map(({ name, effect, availability }) => ({ name, effect, availability }));
    return {
      origin: url.origin, root: url.href, brand: String(manifest.data.brand ?? url.hostname),
      manifestHash: manifest.sha256, actions, excluded,
      call: async (action, args) => {
        if (!actions.includes(action) || action.effect !== 'read' || action.availability !== 'bridge') throw Error('Only discovered read-only actions are supported.');
        if (signal?.aborted) throw Error('Cancelled.');
        return client.request('execute', { name: action.name, args, requestId: crypto.randomUUID(), slyData: {} });
      },
      close: () => { signal?.removeEventListener('abort', cancel); client.dispose(); }
    };
  } catch (error) {
    signal?.removeEventListener('abort', cancel);
    client.dispose();
    throw error;
  }
}

export async function compileLivePolicy(action, inputs, holdouts, invoke, { progress = () => {}, signal } = {}) {
  if (action.effect !== 'read' || action.availability !== 'bridge') throw Error('Only public read-only bridge actions can be tested.');
  const schema = action.inputSchema;
  checkSchema(schema);
  if (schema.type !== 'object') throw Error('The action must accept an object.');
  if (!Array.isArray(inputs) || !inputs.length || inputs.length > 4 ||
      !Array.isArray(holdouts) || !holdouts.length || holdouts.length > 4 ||
      [...inputs, ...holdouts].some(row => !plain(row))) throw Error('Provide 1–4 training and 1–4 holdout objects.');
  const records = cloneData([...inputs, ...holdouts]);
  const all = [...new Set(records.flatMap(Object.keys))];
  const fields = all.filter(key => Object.hasOwn(schema.properties, key));
  const localFields = all.filter(key => !fields.includes(key));
  if (fields.length > 6) throw Error('This version supports at most six action fields per experiment.');
  const full = records.map(row => filterSlyData(row, fields));
  full.forEach(row => validateData(schema, row));
  const seen = new Set(full.slice(0,inputs.length).map(row => JSON.stringify(canonical(row))));
  for (const row of full.slice(inputs.length)) {
    const key = JSON.stringify(canonical(row));
    if (seen.has(key)) throw Error('Each verification example needs distinct action inputs. Changing only local fields does not count.');
    seen.add(key);
  }
  const baseline = [];
  const attempts = [];
  let calls = 0;
  const send = async args => {
    if (signal?.aborted) throw Error('Cancelled.');
    if (++calls > limit) throw Error('Experiment exceeded its 64-call budget.');
    progress({ calls, args: Object.keys(args) });
    const started = performance.now();
    try {
      const value = await invoke(args);
      const ok = !(plain(value) && value.ok === false);
      return { ok, fields: Object.keys(args), value: cloneData(value), durationMs: Math.round(performance.now() - started) };
    } catch (error) {
      if (signal?.aborted) throw Error('Cancelled.');
      return { ok: false, unknown: true, fields: Object.keys(args), error: 'Remote action did not complete.', durationMs: Math.round(performance.now() - started) };
    }
  };
  for (const row of full) {
    const result = await send(row);
    baseline.push(result);
    if (!result.ok) return { verified: false, reason: 'Full-input baseline failed.', baseline, attempts, calls };
  }

  const candidates = Array.from({ length: 2 ** fields.length }, (_, mask) => fields.filter((_, i) => mask & (1 << i)))
    .sort((a,b) => a.length - b.length);
  let winner = null;
  let uncertain = false;
  for (const keys of candidates) {
    const projected = inputs.map(row => filterSlyData(row, keys));
    try { projected.forEach(row => validateData(schema,row)); }
    catch { attempts.push({ keys, status: 'schema rejected' }); continue; }
    const results = keys.length === fields.length ? baseline.slice(0, inputs.length) : [];
    if (!results.length) for (const row of projected) results.push(await send(row));
    const matches = results.every((result, i) => result.ok && same(result.value, baseline[i].value));
    uncertain ||= results.some(result => result.unknown);
    attempts.push({ keys, status: matches ? 'matched' : results.some(result => result.unknown) ? 'unresolved' : 'changed', results });
    if (matches) { winner = keys; break; }
  }
  if (!winner || uncertain) return { verified: false, reason: 'Could not establish a smallest matching subset.', baseline, attempts, calls };
  const policy = downstreamRule(winner);
  const pairs = [];
  for (const [i, row] of holdouts.entries()) {
    const expected = baseline[inputs.length+i];
    const actual = await send(filterSlyData(row, allowedDownstreamSly(policy)));
    pairs.push({ expected, actual, match: actual.ok && same(actual.value, expected.value) });
  }
  const verified = pairs.every(pair => pair.match);
  return { verified, reason: verified ? 'All training outcomes and held-out outcomes preserved.' : 'At least one unseen example changed or failed.',
    policy: verified ? policy : null, candidate: winner, fields, localFields, baseline, attempts, pairs, calls };
}
