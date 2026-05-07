import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { redis } from './redis.js';
import { config } from './config.js';
import { generateId } from './ids.js';

const REFRESH_TTL = 7 * 24 * 60 * 60; // 7 days in seconds
const SESSION_PREFIX = 'sess:';

/** SHA-256 hash a token before storing in Redis. */
function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

export const sessionManager = {
  /**
   * Create a new session: issue access token + refresh token,
   * store refresh hash in Redis under sess:{sessionId}.
   *
   * @param {{ id: string, email: string, name: string }} user
   * @returns {Promise<{ accessToken: string, refreshToken: string, sessionId: string }>}
   */
  async create(user) {
    const sessionId = generateId();
    const familyId = generateId(); // for refresh token reuse detection

    // Access token — short-lived JWT
    const accessToken = jwt.sign(
      { sub: user.id, email: user.email, sessionId },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn }
    );

    // Refresh token — opaque random value
    const refreshToken = randomBytes(48).toString('base64url');
    const refreshHash = hashToken(refreshToken);

    // Store session in Redis
    await redis.set(
      `${SESSION_PREFIX}${sessionId}`,
      JSON.stringify({
        userId: user.id,
        refreshHash,
        familyId,
        createdAt: Date.now(),
      }),
      'EX',
      REFRESH_TTL
    );

    return { accessToken, refreshToken, sessionId };
  },

  /**
   * Refresh a session: verify old refresh token, rotate to new one.
   * Implements reuse detection — if the old hash doesn't match, revoke the family.
   *
   * @param {string} sessionId
   * @param {string} refreshToken
   * @returns {Promise<{ accessToken: string, refreshToken: string }>}
   */
  async refresh(sessionId, refreshToken) {
    const key = `${SESSION_PREFIX}${sessionId}`;
    const raw = await redis.get(key);
    if (!raw) return null;

    const session = JSON.parse(raw);
    const incomingHash = hashToken(refreshToken);

    // Reuse detection: if hash doesn't match, someone replayed an old token
    if (session.refreshHash !== incomingHash) {
      await redis.del(key); // revoke entire session
      return null;
    }

    // Look up user for new access token
    const userId = session.userId;

    // Rotate refresh token
    const newRefreshToken = randomBytes(48).toString('base64url');
    const newRefreshHash = hashToken(newRefreshToken);

    const accessToken = jwt.sign(
      { sub: userId, sessionId },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpiresIn }
    );

    // Update session with new refresh hash
    await redis.set(
      key,
      JSON.stringify({
        ...session,
        refreshHash: newRefreshHash,
        rotatedAt: Date.now(),
      }),
      'EX',
      REFRESH_TTL
    );

    return { accessToken, refreshToken: newRefreshToken };
  },

  /**
   * Destroy a session (logout).
   * @param {string} sessionId
   */
  async destroy(sessionId) {
    await redis.del(`${SESSION_PREFIX}${sessionId}`);
  },

  /**
   * Get session data.
   * @param {string} sessionId
   */
  async get(sessionId) {
    const raw = await redis.get(`${SESSION_PREFIX}${sessionId}`);
    return raw ? JSON.parse(raw) : null;
  },

  /**
   * Destroy all sessions for a given user (e.g. after password reset).
   * Scans Redis for sess:* keys belonging to this userId.
   * @param {string} userId
   */
  async destroyAllForUser(userId) {
    let cursor = '0';
    const keysToDelete = [];

    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', `${SESSION_PREFIX}*`, 'COUNT', 100);
      cursor = nextCursor;

      for (const key of keys) {
        const raw = await redis.get(key);
        if (raw) {
          const session = JSON.parse(raw);
          if (session.userId === userId) {
            keysToDelete.push(key);
          }
        }
      }
    } while (cursor !== '0');

    if (keysToDelete.length > 0) {
      await redis.del(...keysToDelete);
    }

    return keysToDelete.length;
  },
};
