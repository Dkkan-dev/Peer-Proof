import { probeNetwork } from './probes.js';

self.onmessage = event => {
  try {
    self.postMessage({ ok: true, result: probeNetwork(event.data) });
  } catch (error) {
    self.postMessage({ ok: false, error: error.message });
  }
};
