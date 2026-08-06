/**
 * Column-level encryption (Jira 9.x) — security-critical, so tested directly:
 * round-trip, per-workspace key isolation, tamper detection, non-determinism.
 * Pure unit test (no DB); MASTER_ENCRYPTION_KEY is set by global-setup.
 */
import { encryptField, decryptField, reencryptField, maskTail } from '../src/lib/crypto.js';
import { config } from '../src/lib/config.js';

const WS_A = '01ARZ3NDEKTSV4RRFFQ69G5FAV';
const WS_B = '01BX5ZZKBKACTAV9WEVGEMMVRZ';

describe('encryptField / decryptField', () => {
  test('round-trips a value within a workspace', () => {
    const tfn = '123456782';
    const enc = encryptField(tfn, WS_A);
    expect(enc).toMatch(/^v1\./);
    expect(enc).not.toContain(tfn); // ciphertext doesn't leak the plaintext
    expect(decryptField(enc, WS_A)).toBe(tfn);
  });

  test('null / empty round-trip as null (nullable columns)', () => {
    expect(encryptField(null, WS_A)).toBeNull();
    expect(encryptField('', WS_A)).toBeNull();
    expect(decryptField(null, WS_A)).toBeNull();
  });

  test('ciphertext is non-deterministic (fresh IV each time)', () => {
    const a = encryptField('062-000', WS_A);
    const b = encryptField('062-000', WS_A);
    expect(a).not.toBe(b);
    expect(decryptField(a, WS_A)).toBe('062-000');
    expect(decryptField(b, WS_A)).toBe('062-000');
  });

  test("another workspace's key cannot decrypt it (GCM auth fails)", () => {
    const enc = encryptField('12345678', WS_A);
    expect(() => decryptField(enc, WS_B)).toThrow();
  });

  test('tampered ciphertext is rejected', () => {
    const enc = encryptField('sensitive', WS_A);
    const parts = enc.split('.');
    // Flip a byte in the ciphertext segment.
    const buf = Buffer.from(parts[3], 'base64');
    buf[0] ^= 0xff;
    parts[3] = buf.toString('base64');
    expect(() => decryptField(parts.join('.'), WS_A)).toThrow();
  });

  test('malformed payloads are rejected', () => {
    expect(() => decryptField('not-a-ciphertext', WS_A)).toThrow(/malformed|unsupported/);
    expect(() => decryptField('v2.a.b.c', WS_A)).toThrow(/malformed|unsupported/);
  });
});

/**
 * Master-key rotation (Jira 6.2). The runbook promises zero downtime: during
 * the window both keys are configured, writes use the new one, reads fall back
 * to the old one. These tests are the contract that promise rests on.
 */
describe('master key rotation', () => {
  const OLD_KEY = config.masterEncryptionKey;
  const NEW_KEY = 'rotated-master-key-for-tests';

  afterEach(() => {
    config.masterEncryptionKey = OLD_KEY;
    config.previousMasterEncryptionKey = '';
  });

  test('a value written under the old key still decrypts during the window', () => {
    const enc = encryptField('123456782', WS_A);

    config.masterEncryptionKey = NEW_KEY;
    config.previousMasterEncryptionKey = OLD_KEY;

    expect(decryptField(enc, WS_A)).toBe('123456782');
  });

  test('new writes use the new key and are unreadable once the window closes', () => {
    config.masterEncryptionKey = NEW_KEY;
    config.previousMasterEncryptionKey = OLD_KEY;
    const enc = encryptField('987654321', WS_A);

    // Roll back to the old key alone, as if the rotation were abandoned.
    config.masterEncryptionKey = OLD_KEY;
    config.previousMasterEncryptionKey = '';
    expect(() => decryptField(enc, WS_A)).toThrow();
  });

  test('without a previous key configured, old ciphertext fails loudly', () => {
    const enc = encryptField('sensitive', WS_A);

    config.masterEncryptionKey = NEW_KEY;
    config.previousMasterEncryptionKey = '';

    expect(() => decryptField(enc, WS_A)).toThrow();
  });

  test('the fallback is still workspace-scoped — it is not a master skeleton key', () => {
    const enc = encryptField('secret', WS_A);

    config.masterEncryptionKey = NEW_KEY;
    config.previousMasterEncryptionKey = OLD_KEY;

    expect(() => decryptField(enc, WS_B)).toThrow();
  });

  test('reencryptField migrates a row onto the current key', () => {
    const enc = encryptField('123456782', WS_A);

    config.masterEncryptionKey = NEW_KEY;
    config.previousMasterEncryptionKey = OLD_KEY;
    const migrated = reencryptField(enc, WS_A);

    // Now readable with the new key alone — the window can close.
    config.previousMasterEncryptionKey = '';
    expect(decryptField(migrated, WS_A)).toBe('123456782');
  });

  test('a previous key equal to the current one is ignored, not retried', () => {
    config.previousMasterEncryptionKey = config.masterEncryptionKey;
    const enc = encryptField('round-trip', WS_A);
    expect(decryptField(enc, WS_A)).toBe('round-trip');
    // Wrong workspace still fails — the no-op fallback grants nothing.
    expect(() => decryptField(enc, WS_B)).toThrow();
  });
});

describe('maskTail', () => {
  test('reveals only the last N characters', () => {
    expect(maskTail('123456789', 3)).toBe('••••••789');
    expect(maskTail('12345678', 4)).toBe('••••5678');
    expect(maskTail('', 3)).toBe('');
    expect(maskTail(null, 3)).toBe('');
  });
});
