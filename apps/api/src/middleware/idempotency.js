import crypto from 'node:crypto';
import { redis } from '../lib/redis.js';
import { logger } from '../lib/logger.js';

const TTL_SECONDS = 24 * 60 * 60;
const KEY_HEADER = 'idempotency-key';
const MAX_KEY_LEN = 255;
const KEY_RE = /^[A-Za-z0-9_-]{8,255}$/;

const lockKey = (scope, key) => `idem:lock:${scope}:${key}`;
const respKey = (scope, key) => `idem:resp:${scope}:${key}`;

function hashBody(body) {
  const canonical = JSON.stringify(body ?? null);
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

/**
 * Per-route idempotency. The first request through with a given
 * `Idempotency-Key` reserves the key (24h SET NX) and proceeds to the
 * handler. The handler's response is cached so any later request with
 * the same key short-circuits to the cached response.
 *
 * Replay safety: the cached entry stores a sha256 of the original body.
 * A second request with the same key but a different body is rejected
 * 422 — the spec's "idempotent" contract is "same key + same body =
 * same response", not "same key wins regardless of body".
 *
 * In-flight collision (race between two POSTs with the same key):
 * second caller sees the lock present but no cached response yet, so we
 * respond 409 — the client should retry with backoff.
 *
 * Redis failures fail-open: we log and let the request through so a
 * Redis flap doesn't take down checkout. The repeated-request guarantee
 * is downgraded for the duration of the outage but the order won't
 * silently fail.
 *
 * Usage:
 *   router.post('/x', requireIdempotency('checkout-session'), handler)
 */
export function requireIdempotency(scope) {
  return async (req, res, next) => {
    const key = String(req.get(KEY_HEADER) || '').trim();
    if (!key) {
      return next({
        statusCode: 400,
        code: 'idempotency_key_required',
        message: 'Idempotency-Key header is required for this endpoint',
      });
    }
    if (key.length > MAX_KEY_LEN || !KEY_RE.test(key)) {
      return next({
        statusCode: 400,
        code: 'idempotency_key_invalid',
        message: 'Idempotency-Key must be 8-255 chars, [A-Za-z0-9_-]',
      });
    }

    const bodyHash = hashBody(req.body);
    let cached;
    let lockSet;

    try {
      cached = await redis.get(respKey(scope, key));
    } catch (err) {
      logger.warn({ err, scope }, 'idempotency: redis get failed, failing open');
      return next();
    }

    if (cached) {
      let parsed;
      try {
        parsed = JSON.parse(cached);
      } catch {
        // Corrupt entry — drop it and let the handler re-run.
        await redis.del(respKey(scope, key)).catch(() => {});
        return next();
      }
      if (parsed.body_hash && parsed.body_hash !== bodyHash) {
        return next({
          statusCode: 422,
          code: 'idempotency_key_mismatch',
          message: 'Idempotency-Key was previously used with a different request body',
        });
      }
      res.set('Idempotent-Replayed', 'true');
      return res.status(parsed.status || 200).json(parsed.payload);
    }

    try {
      // Reserve the slot. NX means we only set if it doesn't exist —
      // the second concurrent caller loses this race.
      lockSet = await redis.set(lockKey(scope, key), bodyHash, 'EX', 60, 'NX');
    } catch (err) {
      logger.warn({ err, scope }, 'idempotency: redis set NX failed, failing open');
      return next();
    }

    if (!lockSet) {
      // Another request with the same key is in flight and hasn't
      // finished yet. The first caller will populate the cached
      // response; the client should retry.
      return next({
        statusCode: 409,
        code: 'idempotency_in_flight',
        message: 'A request with this Idempotency-Key is already in flight; retry shortly',
      });
    }

    // Capture the handler's response. We intercept `res.json` so we
    // can cache the payload without changing handler code.
    const originalJson = res.json.bind(res);
    res.json = (payload) => {
      const status = res.statusCode || 200;
      // Only cache 2xx — a 5xx shouldn't lock the key for 24h.
      if (status >= 200 && status < 300) {
        const entry = JSON.stringify({ status, payload, body_hash: bodyHash });
        redis
          .set(respKey(scope, key), entry, 'EX', TTL_SECONDS)
          .catch((err) => logger.warn({ err, scope }, 'idempotency: cache write failed'));
      }
      // Release the in-flight lock either way.
      redis.del(lockKey(scope, key)).catch(() => {});
      return originalJson(payload);
    };

    next();
  };
}
