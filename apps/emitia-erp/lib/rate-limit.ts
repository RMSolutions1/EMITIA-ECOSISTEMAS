interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const memoryStore = new Map<string, RateLimitEntry>();

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
}

async function getRedisClient(): Promise<{ incr: (key: string) => Promise<number>; pexpire: (key: string, ms: number) => Promise<void>; ttl: (key: string) => Promise<number> } | null> {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;

  try {
    const mod = await import('ioredis').catch(() => null);
    if (!mod?.default) return null;
    const client = new mod.default(redisUrl);
    return {
      incr: (key: string) => client.incr(key),
      pexpire: (key: string, ms: number) => client.pexpire(key, ms).then(() => undefined),
      ttl: (key: string) => client.pttl(key),
    };
  } catch {
    return null;
  }
}

export async function rateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000,
): Promise<RateLimitResult> {
  const redis = await getRedisClient();
  const now = Date.now();

  if (redis) {
    const redisKey = `ratelimit:${key}`;
    const count = await redis.incr(redisKey);
    if (count === 1) {
      await redis.pexpire(redisKey, windowMs);
    }
    const ttl = await redis.ttl(redisKey);
    const resetAt = now + (ttl > 0 ? ttl : windowMs);
    const remaining = Math.max(0, limit - count);
    return {
      success: count <= limit,
      limit,
      remaining,
      resetAt,
    };
  }

  const entry = memoryStore.get(key);
  if (!entry || entry.resetAt <= now) {
    memoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, limit, remaining: limit - 1, resetAt: now + windowMs };
  }

  entry.count += 1;
  memoryStore.set(key, entry);
  const remaining = Math.max(0, limit - entry.count);
  return {
    success: entry.count <= limit,
    limit,
    remaining,
    resetAt: entry.resetAt,
  };
}
