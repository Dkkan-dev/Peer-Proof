import test from 'node:test';
import assert from 'node:assert/strict';
import { demoAudit } from '../site/core/demo.js';
import { createPassport, verifyPassport, reportDigest, MAX_PASSPORT_BYTES } from '../site/core/passport.js';

test('passport round-trip binds the report and its file hashes to the displayed digest', async () => {
  const report = { ...demoAudit('canary'), files: [
    { role: 'manifest', url: 'https://example.com/agent-manifest.json', sha256: 'a'.repeat(64) }
  ] };
  const passport = await createPassport(report);
  assert.equal(passport.sha256, await reportDigest(report));
  const verified = await verifyPassport(JSON.stringify(passport, null, 2), passport.sha256);
  assert.deepEqual(verified.report, report);
  assert.equal(verified.expectedMatched, true);
  passport.report.files[0].sha256 = 'b'.repeat(64);
  await assert.rejects(verifyPassport(JSON.stringify(passport)), /digest mismatch/);
});

test('tampered and replaced reports cannot match an independently trusted digest', async () => {
  const original = await createPassport(demoAudit('injection'));
  const replacement = await createPassport(demoAudit('clean'));
  await assert.rejects(verifyPassport(JSON.stringify(replacement), original.sha256), /independently supplied/);
  replacement.report.score = 37;
  await assert.rejects(verifyPassport(JSON.stringify(replacement)), /digest mismatch/);
  assert.equal((await verifyPassport(JSON.stringify(original))).expectedMatched, false);
});

test('reject malformed, unsupported and oversized passports', async () => {
  await assert.rejects(verifyPassport('{'), /valid JSON/);
  await assert.rejects(verifyPassport('{"version":2}'), /Unsupported/);
  await assert.rejects(verifyPassport(' '.repeat(MAX_PASSPORT_BYTES + 1)), /limit/);
  const malformed = await createPassport({ score: 100 });
  await assert.rejects(verifyPassport(JSON.stringify(malformed)), /required evidence/);
});
