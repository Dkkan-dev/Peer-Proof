import { customScenario } from './scenarios.js';
import { minimise } from './minimum.js';
import { deployment, isDeploymentOrigin } from './deployment.js';

export function parseDraft(json) {
  if (typeof json !== 'string' || json.length > 12000) throw Error('Draft too large');
  const { title, fields, rows } = JSON.parse(json);
  if (typeof title !== 'string' || !Array.isArray(fields) || fields.some(k => typeof k !== 'string') ||
      !Array.isArray(rows) || rows.some(r => !Array.isArray(r))) throw Error('Invalid draft');
  customScenario({ title, fields, rows });
  return { title, fields, rows };
}

export function verifyDelivery(task, signal) {
  if (!['standard','insured'].includes(task) || !isDeploymentOrigin(location, deployment.peerOrigin))
    throw Error('Delivery verification unavailable on this origin.');
  const report = minimise(task);
  const partner = deployment.partnerOrigin;
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.referrerPolicy = 'no-referrer';
    frame.src = new URL(deployment.partnerPath + 'quote.html', partner).href;
    const abort = () => finish();
    const timeout = setTimeout(abort, 10000);
    function finish(receipt) {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
      window.removeEventListener('message', receive);
      frame.onload = null;
      frame.remove();
      if (receipt) resolve(receipt);
      else reject(Error('Partner unavailable or cancelled.'));
    }
    function receive(event) {
      if (event.origin !== partner || event.source !== frame.contentWindow || event.data?.type !== 'peerproof:receipt') return;
      const { cents } = event.data;
      const expected = [...report.before.cents, ...report.after.cents];
      const valid = Array.isArray(cents) && cents.length === expected.length && cents.every(n => Number.isSafeInteger(n));
      const pass = valid && expected.every((n,i) => n === cents[i]);
      finish({ origin: partner, task, pass, expected, ...(valid && { cents }),
        originalFields: report.before.keys, reducedFields: report.after.keys });
    }
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort, { once:true });
    window.addEventListener('message', receive);
    frame.onload = () => frame.contentWindow?.postMessage({ type:'peerproof:quote', task,
      inputs:[...report.before.payloads, ...report.after.payloads] }, partner);
    document.body.append(frame);
  });
}

export function labActions(actions) {
  actions.register({
    name:'draft_scenario', effect:'read',
    description:'Stage a fictional editable example table for review. Pass a JSON string with title, fields (lowercase snake_case) and rows (arrays of strings in field order plus one expected result at the end). Use 3–6 fields and 3–5 rows. Vary one relevant input per row. No personal information.',
    inputSchema:{ type:'object', properties:{ draft:{ type:'string' } }, required:['draft'], additionalProperties:false },
    execute:({ draft }) => {
      const detail = parseDraft(draft);
      document.dispatchEvent(new CustomEvent('lab-draft',{ detail }));
      return { staged:true, instruction:'Review the draft above the chat, then load and test it in the playground.' };
    }
  });
  actions.register({
    name:'verify_delivery', effect:'read',
    description:'Request browser approval to compare original and reduced synthetic quotes at the courier partner. Prices in SGD cents.',
    inputSchema:{ type:'object', properties:{ task:{ type:'string', enum:['standard','insured'] } }, required:['task'], additionalProperties:false },
    execute:async ({ task }, { signal }) => {
      document.dispatchEvent(new CustomEvent('lab-receipt',{ detail:null }));
      if (!confirm('Send three fictional parcels with all fields and again with reduced fields to ' + deployment.partnerOrigin + '? The model receives field names and prices.')) {
        document.dispatchEvent(new CustomEvent('lab-receipt',{ detail:{ status:'Partner check declined.' } }));
        return { status:'declined' };
      }
      let detail;
      try {
        detail = await verifyDelivery(task, signal);
      } catch (err) {
        document.dispatchEvent(new CustomEvent('lab-receipt',{ detail:{ status:'Partner unavailable. No comparison was completed.' } }));
        throw err;
      }
      document.dispatchEvent(new CustomEvent('lab-receipt',{ detail }));
      return detail;
    }
  });
}
