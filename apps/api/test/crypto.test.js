/**
 * Column-level encryption (Jira 9.x) — security-critical, so tested directly:
 * round-trip, per-workspace key isolation, tamper detection, non-determinism.
 * Pure unit test (no DB); MASTER_ENCRYPTION_KEY is set by global-setup.
 */
import { encryptField, decryptField, maskTail } from '../src/lib/crypto.js';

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

describe('maskTail', () => {
  test('reveals only the last N characters', () => {
    expect(maskTail('123456789', 3)).toBe('••••••789');
    expect(maskTail('12345678', 4)).toBe('••••5678');
    expect(maskTail('', 3)).toBe('');
    expect(maskTail(null, 3)).toBe('');
  });
});
