import { redis } from './redis.js';
import { logger } from './logger.js';

// Thin read-through cache for hot public read paths. Brief TTL (default
// 60s) — long enough to absorb a thundering herd on a viral product link,
// short enough that editors don't have to wait long for changes to surface.
//
// Cache MISSES gracefully on Redis errors so storefront reads continue
// working even if Redis is degraded. We log at debug level so a flap
// doesn't drown the request log.
export async function withCache(key, ttlSeconds, loader) {
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit);
  } catch (err) {
    logger.debug({ err, key }, 'cache get failed; falling through to loader');
  }

  const fresh = await loader();

  try {
    await redis.set(key, JSON.stringify(fresh), 'EX', ttlSeconds);
  } catch (err) {
    logger.debug({ err, key }, 'cache set failed; serving uncached value');
  }

  return fresh;
}

// Invalidate every key under a tenant. Use on settings/pages/products
// mutations once we add cache busting (follow-up).
export async function invalidatePrefix(prefix) {
  try {
    const stream = redis.scanStream({ match: `${prefix}*`, count: 200 });
    const keys = [];
    for await (const chunk of stream) keys.push(...chunk);
    if (keys.length) await redis.del(keys);
  } catch (err) {
    logger.debug({ err, prefix }, 'cache invalidation failed');
  }
}

// Bust every public read cached for one storefront after a mutation that
// changes what visitors see (settings/theme, a page publish, catalogue
// edits). Store identity is slug-keyed; pages/products/categories are
// workspace-keyed — both families are listed in public.service.js, keep the
// prefixes here in sync with the withCache() keys there.
export async function invalidateStorefront({ workspaceId, slug } = {}) {
  if (slug) {
    try {
      await redis.del(`public:store:slug:${slug}`);
    } catch (err) {
      logger.debug({ err, slug }, 'store cache invalidation failed');
    }
  }
  if (workspaceId) await invalidatePrefix(`public:ws:${workspaceId}:`);
}
