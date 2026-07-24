/**
 * Unit tests for the column-level field encryption utility (Epic 9.1).
 * Pure — no DB — but lives under test/ so it runs with the suite.
 */
import { config } from '../src/lib/config.js';
import { encryptField, decryptField, isEncrypted } from '../src/lib/encryption.js';

const WS_A = '01JQ0000000000000000000AAA';
const WS_B = '01JQ0000000000000000000BBB';

beforeAll(() => {
  // Ensure a master key is present regardless of the test environment.
  config.masterEncryptionKey =
    config.masterEncryptionKey || 'test-master-key-do-not-use-in-production-0123456789';
});

describe('encryptField / decryptField', () => {
  test('round-trips a value for the same workspace', () => {
    const secret = '123456782'; // e.g. a TFN
    const stored = encryptField(WS_A, secret);
    expect(isEncrypted(stored)).toBe(true);
    expect(stored).not.toContain(secret);
    expect(decryptField(WS_A, stored)).toBe(secret);
  });

  test('produces a fresh IV each time (ciphertext differs, plaintext matches)', () => {
    const a = encryptField(WS_A, 'same-value');
    const b = encryptField(WS_A, 'same-value');
    expect(a).not.toBe(b);
    expect(decryptField(WS_A, a)).toBe('same-value');
    expect(decryptField(WS_A, b)).toBe('same-value');
  });

  test('a value encrypted for one workspace cannot be decrypted by another', () => {
    const stored = encryptField(WS_A, 'cross-tenant-secret');
    expect(() => decryptField(WS_B, stored)).toThrow();
  });

  test('null / empty input encrypts to null', () => {
    expect(encryptField(WS_A, null)).toBeNull();
    expect(encryptField(WS_A, undefined)).toBeNull();
    expect(encryptField(WS_A, '')).toBeNull();
    expect(decryptField(WS_A, null)).toBeNull();
    expect(decryptField(WS_A, '')).toBeNull();
  });

  test('a tampered ciphertext fails authentication', () => {
    const stored = encryptField(WS_A, 'tamper-me');
    const parts = stored.split(':');
    // Flip the last char of the ciphertext segment.
    const data = parts[3];
    parts[3] = data.slice(0, -1) + (data.slice(-1) === 'A' ? 'B' : 'A');
    expect(() => decryptField(WS_A, parts.join(':'))).toThrow();
  });

  test('malformed values are rejected', () => {
    expect(() => decryptField(WS_A, 'not-encrypted')).toThrow();
    expect(() => decryptField(WS_A, 'v2:a:b:c')).toThrow();
  });
});
