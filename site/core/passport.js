const SHA256 = /^[a-f0-9]{64}$/i;
export const MAX_PASSPORT_BYTES = 4 * 1024 * 1024;

export async function reportDigest(report) {
  const payload = JSON.stringify({ version: 1, report });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function createPassport(report) {
  const snapshot = structuredClone(report);
  return { version: 1, report: snapshot, sha256: await reportDigest(snapshot) };
}

export async function verifyPassport(text, expectedHash = '') {
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > MAX_PASSPORT_BYTES) {
    throw new Error('Passport exceeds the 4 MiB limit.');
  }
  let passport;
  try { passport = JSON.parse(text); }
  catch { throw new Error('Passport must contain valid JSON.'); }

  if (passport?.version !== 1 || typeof passport.sha256 !== 'string' || !SHA256.test(passport.sha256)) {
    throw new Error('Unsupported passport format or invalid SHA-256 digest.');
  }
  const report = passport.report;
  if (!report || typeof report.peerUrl !== 'string' || typeof report.name !== 'string'
      || !Number.isInteger(report.score) || report.score < 0 || report.score > 100
      || !['pass', 'fail', 'review'].includes(report.verdict)
      || !Array.isArray(report.findings) || !Array.isArray(report.files)
      || report.findings.some(item => !item || !['pass', 'fail'].includes(item.status) || typeof item.title !== 'string')
      || report.files.some(file => !file || typeof file.role !== 'string' || typeof file.url !== 'string'
        || typeof file.sha256 !== 'string' || !SHA256.test(file.sha256))) {
    throw new Error('Passport report is missing required evidence.');
  }

  const expected = expectedHash.trim().toLowerCase();
  if (expected && !SHA256.test(expected)) throw new Error('Enter a 64-character SHA-256 digest.');
  const computed = await reportDigest(report);
  if (computed !== passport.sha256.toLowerCase()) throw new Error('Report digest mismatch. The passport contents have changed.');
  if (expected && computed !== expected) throw new Error('Passport does not match the independently supplied digest.');
  return { report, sha256: computed, expectedMatched: Boolean(expected) };
}
