/**
 * Column-level field encryption (AES-256-GCM) with per-workspace keys.
 *
 * Used for sensitive PII that must never be readable at the storage layer —
 * staff TFN, bank BSB, and bank account number (Epic 9.1).
 *
 * Design:
 *   - A single master key lives in the environment (MASTER_ENCRYPTION_KEY).
 *   - A distinct 256-bit key is derived per workspace via HKDF-SHA256 with the
 *     workspace id as salt, so a leaked ciphertext from one workspace cannot be
 *     decrypted with another workspace's derived key.
 *   - Ciphertext is stored as a compact, self-describing string:
 *       v1:<iv>:<authTag>:<ciphertext>     (each part base64url)
 *     The `v1` prefix is a scheme/version marker so the master key can be
 *     rotated later (re-encrypt under `v2`) — see the key-rotation runbook in
 *     infra/runbooks/ before rotating.
 *
 * Plaintext must never be written to logs.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { config } from './config.js';

const SCHEME = 'v1';
const ALGO = 'aes-256-gcm';
const IV_BYTES = 12; // 96-bit nonce, recommended for GCM
const KEY_BYTES = 32; // 256-bit
const INFO = Buffer.from('elvera-column-encryption');

function b64urlEncode(buf) {
  return Buffer.from(buf).toString('base64url');
}

function b64urlDecode(str) {
  return Buffer.from(str, 'base64url');
}

/** Derive the 256-bit AES key for a workspace from the master key. */
function deriveWorkspaceKey(workspaceId) {
  const master = config.masterEncryptionKey;
  if (!master) {
    throw new Error(
      'MASTER_ENCRYPTION_KEY is not configured — cannot encrypt/decrypt sensitive fields',
    );
  }
  if (!workspaceId) {
    throw new Error('workspaceId is required to derive an encryption key');
  }
  // hkdfSync returns an ArrayBuffer; wrap in a Buffer for the cipher API.
  const derived = hkdfSync('sha256', Buffer.from(master), Buffer.from(workspaceId), INFO, KEY_BYTES);
  return Buffer.from(derived);
}

/**
 * Encrypt a plaintext string for a workspace. Returns the compact stored form,
 * or `null` for null/undefined/empty input (nothing to protect).
 */
export function encryptField(workspaceId, plaintext) {
  if (plaintext == null || plaintext === '') return null;
  const key = deriveWorkspaceKey(workspaceId);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${SCHEME}:${b64urlEncode(iv)}:${b64urlEncode(authTag)}:${b64urlEncode(ciphertext)}`;
}

/**
 * Decrypt a stored value for a workspace. Returns `null` for null/empty input.
 * Throws if the value is malformed or fails authentication (wrong key/tampered).
 */
export function decryptField(workspaceId, stored) {
  if (stored == null || stored === '') return null;
  const parts = String(stored).split(':');
  if (parts.length !== 4 || parts[0] !== SCHEME) {
    throw new Error('Malformed or unsupported encrypted value');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = deriveWorkspaceKey(workspaceId);
  const decipher = createDecipheriv(ALGO, key, b64urlDecode(ivB64));
  decipher.setAuthTag(b64urlDecode(tagB64));
  const plaintext = Buffer.concat([decipher.update(b64urlDecode(dataB64)), decipher.final()]);
  return plaintext.toString('utf8');
}

/** True if a value looks like an already-encrypted stored string. */
export function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(`${SCHEME}:`);
}
