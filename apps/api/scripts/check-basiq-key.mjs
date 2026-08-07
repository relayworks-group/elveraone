// Validate BASIQ_API_KEY before wondering why bank feeds don't work.
//
// Checks the shape locally, then asks Basiq — the only definitive answer.
// Basiq rejects a bad key with 404 + "Unable to authenticate", not the 401 you
// would expect, which is easy to misread as a missing resource.
//
// Run:
//   cd apps/api && node scripts/check-basiq-key.mjs            # uses .env
//   cd apps/api && node scripts/check-basiq-key.mjs <paste-key> # test before saving
import '../src/env.js';
import { config } from '../src/lib/config.js';

/* eslint-disable no-console -- CLI diagnostic */

const key = process.argv[2] || config.basiq.apiKey;
const apiUrl = config.basiq.apiUrl;

if (!key) {
  console.log('BASIQ_API_KEY is empty.');
  console.log('Bank feeds are disabled; connect-init returns 503 basiq_not_configured.');
  console.log('Everything else (manual accounts, reconciling, rules) still works.');
  process.exit(0);
}

console.log(`key: ${key.length} chars, ${key.slice(0, 6)}…${key.slice(-4)}`);

// Shape check — a Basiq key is base64 of "<uuid>:<uuid>". Catching a mangled
// paste here is far clearer than a 404 from the API.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
let shapeOk = false;
try {
  const parts = Buffer.from(key, 'base64').toString('utf8').split(':');
  shapeOk = parts.length === 2 && parts.every((p) => UUID.test(p));
  if (!shapeOk) {
    console.log('\n⚠ shape looks wrong — decodes to:');
    for (const [i, p] of parts.entries()) {
      const bad = [...p].map((c, j) => (/[0-9a-f-]/i.test(c) ? null : `'${c}'@${j}`)).filter(Boolean);
      console.log(`   part ${i + 1}: ${p}${bad.length ? `   illegal: ${bad.join(', ')}` : ''}`);
    }
    console.log('   Expected two UUIDs (hex only). Re-copy it from the Basiq dashboard.');
  } else {
    console.log('shape: ok (base64 of two UUIDs)');
  }
} catch {
  console.log('\n⚠ not valid base64.');
}

console.log(`\nasking ${apiUrl}/token …`);
const res = await fetch(`${apiUrl}/token`, {
  method: 'POST',
  headers: {
    Authorization: `Basic ${key}`,
    'Content-Type': 'application/x-www-form-urlencoded',
    'basiq-version': '3.0',
  },
  body: 'scope=SERVER_ACCESS',
});
const body = await res.json().catch(() => null);

if (res.ok && body?.access_token) {
  console.log(`✓ accepted — token issued, expires in ${body.expires_in}s`);
  console.log('\nRestart the API, then Settings → Banking → Connect with Basiq.');
  process.exit(0);
}

const detail = body?.data?.[0]?.detail || body?.detail || JSON.stringify(body);
console.log(`✗ rejected — HTTP ${res.status}: ${detail}`);
console.log('\nGet a fresh key: dashboard.basiq.io → Developers → API keys → copy');
console.log('(use the copy button — selecting the text by hand is how keys get mangled)');
process.exit(1);
