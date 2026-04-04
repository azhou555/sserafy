import Redis from 'ioredis'

const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379'

export const redis = new Redis(redisUrl, {
  connectTimeout: 5000,
  commandTimeout: 3000,
  maxRetriesPerRequest: 2,
  lazyConnect: true,
  tls: redisUrl.startsWith('rediss://') ? {} : undefined,
})

redis.on('error', (err) => {
  console.error('[redis] error:', err.message)
})

export async function redisHealthCheck(): Promise<boolean> {
  try {
    await redis.connect().catch(() => {})
    const pong = await redis.ping()
    return pong === 'PONG'
  } catch {
    return false
  }
}

/**
 * Cache-aside helper.
 * Returns cached value if present, otherwise calls loader, caches result, and returns it.
 */
export async function cacheAside<T>(
  key: string,
  ttlSec: number,
  loader: () => Promise<T>,
): Promise<T> {
  try {
    const cached = await redis.get(key)
    if (cached !== null) return JSON.parse(cached) as T
  } catch {
    // Redis unavailable — fall through to loader
  }

  const fresh = await loader()

  try {
    await redis.set(key, JSON.stringify(fresh), 'EX', ttlSec)
  } catch {
    // Redis unavailable — return fresh value without caching
  }

  return fresh
}
