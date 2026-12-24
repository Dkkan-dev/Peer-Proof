import { customScenario } from './scenarios.js';
import { minimise } from './minimum.js';
import { deployment, isDeploymentOrigin } from './deployment.js';
import { prepareProtectedQuotes, validateQuoteReceipt } from './protected-quote.js';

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
  const inputs = prepareProtectedQuotes(report);
  return exchangeQuotes(task, inputs, signal).then(receipt => ({
    origin: deployment.partnerOrigin, ...validateQuoteReceipt(task, report.before.cents, report.after.keys, receipt),
    originalFields: report.before.keys
  }));
}

// Shared transport for the interactive protected path and synthetic paired evaluation.
export function exchangeQuotes(task, inputs, signal) {
  if (!isDeploymentOrigin(location, deployment.peerOrigin)) throw Error('Quote exchange unavailable on this origin.');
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
      finish(event.data);
    }
    if (signal?.aborted) return abort();
    signal?.addEventListener('abort', abort, { once:true });
    window.addEventListener('message', receive);
    frame.onload = () => frame.contentWindow?.postMessage({ type:'peerproof:quote', task, inputs }, partner);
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
    description:'Request browser approval to send only the minimum synthetic parcel fields to the courier partner and compare the returned quotes and observed fields with the local baseline. Prices in SGD cents.',
    inputSchema:{ type:'object', properties:{ task:{ type:'string', enum:['standard','insured'] } }, required:['task'], additionalProperties:false },
    execute:async ({ task }, { signal }) => {
      document.dispatchEvent(new CustomEvent('lab-receipt',{ detail:null }));
      const fields = minimise(task).after.keys;
      if (!confirm('Send only ' + fields.join(', ') + ' for three fictional parcels to ' + deployment.partnerOrigin + '? The model receives field names and prices.')) {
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
