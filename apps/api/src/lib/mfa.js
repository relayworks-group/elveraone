import { TOTP, Secret } from 'otpauth';
import crypto from 'crypto';

const ISSUER = 'ElveraOne';
const RECOVERY_CODE_COUNT = 8;

/**
 * Generate a new TOTP secret and provisioning URI for QR code.
 */
export function generateMfaSecret(email) {
  const secret = new Secret({ size: 20 });
  const totp = new TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret,
  });

  return {
    secret: secret.base32,
    uri: totp.toString(),
  };
}

/**
 * Validate a TOTP code against a base32 secret.
 */
export function verifyTotpCode(secret, code) {
  const totp = new TOTP({
    issuer: ISSUER,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  });

  // window=1 allows 1 period of clock skew (±30s)
  const delta = totp.validate({ token: code, window: 1 });
  return delta !== null;
}

/**
 * Generate recovery codes (8 random hex strings).
 */
export function generateRecoveryCodes() {
  return Array.from({ length: RECOVERY_CODE_COUNT }, () => crypto.randomBytes(4).toString('hex'));
}

/**
 * Check if a code matches one of the recovery codes. Returns the remaining codes if matched.
 */
export function useRecoveryCode(codes, code) {
  const normalised = code.toLowerCase().trim();
  const index = codes.findIndex((c) => c === normalised);
  if (index === -1) return null;
  // Remove the used code
  const remaining = [...codes];
  remaining.splice(index, 1);
  return remaining;
}
