import crypto from 'node:crypto';
import { redis } from '../lib/redis.js';

/**
 * Idempotency-Key middleware (story 4.10). When the client sends an
 * `Idempotency-Key` header, the first successful (2xx) response is cached in
 * Redis for 24h keyed by workspace + route + key. A replay with the same key
 * and identical body returns the stored response; a replay with a different
 * body is rejected (409). Requests without the header pass straight through.
 *
 * Apply AFTER validate() so the hashed body is the normalised, parsed payload.
 */
const TTL_SECONDS = 24 * 60 * 60;

function hashBody(body) {
  return crypto
    .createHash('sha256')
    .update(JSON.stringify(body ?? {}))
    .digest('hex');
}

export const idempotency = () => async (req, res, next) => {
  const key = req.get('Idempotency-Key');
  if (!key) return next();

  const workspaceId = req.workspaceId || 'anon';
  const path = req.originalUrl.split('?')[0];
  const redisKey = `idem:${workspaceId}:${req.method}:${path}:${key}`;
  const requestHash = hashBody(req.body);

  let reserved;
  try {
    reserved = await redis.set(
      redisKey,
      JSON.stringify({ status: 'pending', request_hash: requestHash }),
      'EX',
      TTL_SECONDS,
      'NX',
    );
  } catch {
    // If Redis is unavailable, don't block the request — fall back to normal flow.
    return next();
  }

  if (!reserved) {
    const raw = await redis.get(redisKey);
    const stored = raw ? JSON.parse(raw) : null;
    if (!stored) return next();
    if (stored.request_hash !== requestHash) {
      return next({
        statusCode: 409,
        code: 'idempotency_key_reuse',
        message: 'Idempotency-Key was reused with a different request body',
      });
    }
    if (stored.status === 'completed') {
      res.set('Idempotent-Replay', 'true');
      return res.status(stored.response_status).json(stored.response_body);
    }
    // A request with this key is still in flight.
    return next({
      statusCode: 409,
      code: 'idempotency_in_progress',
      message: 'A request with this Idempotency-Key is already being processed',
    });
  }

  // First time through — capture the response body so replays can return it.
  // The cache write is flushed BEFORE the response is sent, so a subsequent
  // (even immediate) replay always observes the completed entry rather than a
  // stale 'pending' marker.
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const persist =
      res.statusCode >= 200 && res.statusCode < 300
        ? redis.set(
            redisKey,
            JSON.stringify({
              status: 'completed',
              request_hash: requestHash,
              response_status: res.statusCode,
              response_body: body,
            }),
            'EX',
            TTL_SECONDS,
          )
        : // Don't cache failures — let the client retry.
          redis.del(redisKey);
    persist.catch(() => {}).then(() => originalJson(body));
    return res;
  };

  next();
};
