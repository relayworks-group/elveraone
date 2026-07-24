import crypto from 'node:crypto';
import { config } from './config.js';

/**
 * Column-level encryption for sensitive PII (staff TFN, bank BSB + account —
 * Jira 9.1), per CLAUDE.md §4: AES-256-GCM with a per-workspace data-encryption
 * key derived via HKDF-SHA256 from a single master key held in the environment.
 *
 * Per-workspace keys mean a leaked ciphertext from one workspace can't be
 * decrypted with another's key, and the master key never touches the database.
 *
 * Stored format (all base64, '.'-joined — base64 has no '.'):
 *   v1.<iv>.<authTag>.<ciphertext>
 * The version prefix lets us rotate the scheme later without ambiguity.
 */

const VERSION = 'v1';
const ALGO = 'aes-256-gcm';
const IV_BYTES = 12; // GCM standard nonce length
const KEY_BYTES = 32; // AES-256
const HKDF_INFO = Buffer.from('elvera:column-encryption:v1');

function masterKey() {
  const key = config.masterEncryptionKey;
  if (!key) {
    const err = new Error('MASTER_ENCRYPTION_KEY is not configured — cannot encrypt/decrypt PII');
    err.code = 'encryption_key_missing';
    throw err;
  }
  return Buffer.from(key, 'utf8');
}

/**
 * Derive the 32-byte data key for a workspace. Deterministic (same workspace
 * always yields the same key) so stored ciphertext stays decryptable; the
 * workspace id is the HKDF salt so keys are isolated per tenant.
 */
function deriveKey(workspaceId) {
  if (!workspaceId) throw new Error('deriveKey: workspaceId is required');
  const derived = crypto.hkdfSync(
    'sha256',
    masterKey(),
    Buffer.from(String(workspaceId)),
    HKDF_INFO,
    KEY_BYTES,
  );
  return Buffer.from(derived);
}

/**
 * Encrypt a plaintext string for a workspace. Returns null for null/empty
 * input so nullable columns round-trip cleanly.
 * @param {string|null|undefined} plaintext
 * @param {string} workspaceId
 * @returns {string|null}
 */
export function encryptField(plaintext, workspaceId) {
  if (plaintext == null || plaintext === '') return null;
  const key = deriveKey(workspaceId);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}.${iv.toString('base64')}.${tag.toString('base64')}.${ct.toString('base64')}`;
}

/**
 * Decrypt a stored payload for a workspace. Returns null for null input.
 * Throws if the payload was tampered with (GCM auth failure) or was encrypted
 * for a different workspace (wrong key → auth failure).
 * @param {string|null|undefined} payload
 * @param {string} workspaceId
 * @returns {string|null}
 */
export function decryptField(payload, workspaceId) {
  if (payload == null || payload === '') return null;
  const parts = String(payload).split('.');
  if (parts.length !== 4 || parts[0] !== VERSION) {
    const err = new Error('decryptField: malformed or unsupported ciphertext');
    err.code = 'decrypt_failed';
    throw err;
  }
  const [, ivB, tagB, ctB] = parts;
  const key = deriveKey(workspaceId);
  const decipher = crypto.createDecipheriv(ALGO, key, Buffer.from(ivB, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(ctB, 'base64')), decipher.final()]).toString('utf8');
}

/**
 * Mask a value for display, revealing only the last `visible` characters —
 * e.g. maskTail('123456789', 3) → '••••••789'. Used so API responses show a
 * recognisable hint without leaking the full TFN / account number.
 */
export function maskTail(value, visible = 3) {
  const s = String(value ?? '');
  if (!s) return '';
  const tail = s.slice(-visible);
  return '•'.repeat(Math.max(0, s.length - tail.length)) + tail;
}
