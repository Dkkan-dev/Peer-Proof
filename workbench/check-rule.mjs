#!/usr/bin/env node
// Compare a reviewed Peerproof field baseline with fresh, trusted browser evidence.
// Local files only. No network, dependencies or output of fixture values.
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';

function fields(keys) {
  if (!Array.isArray(keys) || keys.some(k => typeof k !== 'string') || new Set(keys).size !== keys.length)
    throw Error('Invalid field list.');
  return [...keys].sort();
}
export function compare(base, report) {
  for (const key of ['target','action','manifestHash']) {
    if (typeof base[key] !== 'string' || !base[key] || base[key] !== report[key])
      throw Error('Destination, action or manifest changed. Review required.');
  }
  if (report.recordedReplay) throw Error('Recorded replay cannot serve as fresh evidence.');
  const r = report.result;
  if (r?.verified !== true) throw Error('No verified rule.');
  const expected = fields(base.fields);
  if (!equal(expected,fields(r.candidate)) || !equal(expected,fields(r.policy?.allow?.to_downstream?.sly_data)))
    throw Error('Sharing fields changed. Review required.');
  if (!Array.isArray(r.pairs) || !r.pairs.length || r.pairs.length !== report.holdouts?.length)
    throw Error('Missing verification results.');
  for (const pair of r.pairs) {
    if (pair.match !== true || pair.expected?.ok !== true || pair.actual?.ok !== true ||
        !Object.hasOwn(pair.expected,'value') || !Object.hasOwn(pair.actual,'value') ||
        !equal(pair.expected.value,pair.actual.value) ||
        fields(pair.actual.fields).some(key => !expected.includes(key)))
      throw Error('Verification response or transmitted fields failed review.');
  }
  return r.pairs.length;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) try {
  if (process.argv.length !== 4) throw Error('Usage: node check-rule.mjs baseline.json peerproof-live-policy.json');
  const inputs = process.argv.slice(2).map(path => JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,'')));
  console.log('PASS - same rule and manifest, ' + compare(...inputs) + ' matching verification responses.');
} catch (error) {
  console.error('BLOCK - ' + (error.constructor === Error && !error.code ? error.message : 'Invalid evidence or unreadable files.'));
  process.exitCode = 1;
}
