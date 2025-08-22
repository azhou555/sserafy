import { getRedisClient } from '../lib/redis.js'
import logger from '../utils/logger.js'

interface CacheOptions {
  ttl?: number
  serialize?: boolean
}

export class RedisService {
  private static client = getRedisClient()
  private static isDisabled = process.env.DISABLE_REDIS_CACHE === 'true'

  static async get<T>(key: string): Promise<T | null> {
    if (this.isDisabled) {
      logger.warn({ key }, 'Redis cache disabled, returning null')
      return null
    }

    try {
      const value = await this.client.get(key)
      if (!value) {
        logger.debug({ key, cache: 'miss' }, 'Cache miss')
        return null
      }

      logger.debug({ key, cache: 'hit' }, 'Cache hit')
      return JSON.parse(value)
    } catch (error) {
      logger.warn({ error, key, cache: 'error' }, 'Redis get failed, returning null')
      return null
    }
  }

  static async set(key: string, value: any, options: CacheOptions = {}): Promise<void> {
    if (this.isDisabled) {
      logger.warn({ key }, 'Redis cache disabled, skipping set')
      return
    }

    try {
      const serialized = JSON.stringify(value)
      if (options.ttl) {
        await this.client.setex(key, options.ttl, serialized)
      } else {
        await this.client.set(key, serialized)
      }
      logger.debug({ key, ttl: options.ttl }, 'Cache set')
    } catch (error) {
      logger.warn({ error, key }, 'Redis set failed')
    }
  }

  static async setWithTTL(key: string, value: any, ttlSeconds: number): Promise<void> {
    return this.set(key, value, { ttl: ttlSeconds })
  }

  static async del(key: string): Promise<void> {
    if (this.isDisabled) {
      return
    }

    try {
      await this.client.del(key)
      logger.debug({ key }, 'Cache deleted')
    } catch (error) {
      logger.warn({ error, key }, 'Redis delete failed')
    }
  }

  static async deletePattern(pattern: string): Promise<void> {
    if (this.isDisabled) {
      return
    }

    try {
      const keys = await this.client.keys(pattern)
      if (keys.length > 0) {
        await this.client.del(...keys)
        logger.debug({ pattern, count: keys.length }, 'Cache pattern deleted')
      }
    } catch (error) {
      logger.warn({ error, pattern }, 'Redis pattern delete failed')
    }
  }

  static async exists(key: string): Promise<boolean> {
    if (this.isDisabled) {
      return false
    }

    try {
      const result = await this.client.exists(key)
      return result === 1
    } catch (error) {
      logger.warn({ error, key }, 'Redis exists check failed')
      return false
    }
  }

  static async incr(key: string): Promise<number> {
    if (this.isDisabled) {
      logger.warn({ key }, 'Redis cache disabled, cannot increment')
      return 0
    }

    try {
      return await this.client.incr(key)
    } catch (error) {
      logger.warn({ error, key }, 'Redis incr failed')
      return 0
    }
  }

  static async expire(key: string, seconds: number): Promise<void> {
    if (this.isDisabled) {
      return
    }

    try {
      await this.client.expire(key, seconds)
      logger.debug({ key, ttl: seconds }, 'Cache expiry set')
    } catch (error) {
      logger.warn({ error, key }, 'Redis expire failed')
    }
  }

  // Session-specific caching methods following CLAUDE.md patterns
  
  static async cacheSessionDetail(sessionId: string, sessionData: any, ttlSeconds = 3600): Promise<void> {
    const key = `session:detail:${sessionId}`
    await this.setWithTTL(key, sessionData, ttlSeconds)
  }

  static async getCachedSessionDetail(sessionId: string): Promise<any | null> {
    const key = `session:detail:${sessionId}`
    return this.get(key)
  }

  static async cacheUserSessions(userId: string, queryHash: string, sessionsData: any, ttlSeconds = 600): Promise<void> {
    const key = `sessions:user:${userId}:${queryHash}`
    await this.setWithTTL(key, sessionsData, ttlSeconds)
  }

  static async getCachedUserSessions(userId: string, queryHash: string): Promise<any | null> {
    const key = `sessions:user:${userId}:${queryHash}`
    return this.get(key)
  }

  static async cacheSessionStats(userId: string, statsData: any, ttlSeconds = 1800): Promise<void> {
    const key = `session:stats:${userId}`
    await this.setWithTTL(key, statsData, ttlSeconds)
  }

  static async getCachedSessionStats(userId: string): Promise<any | null> {
    const key = `session:stats:${userId}`
    return this.get(key)
  }

  static async invalidateUserSessionCache(userId: string): Promise<void> {
    await Promise.all([
      this.deletePattern(`sessions:user:${userId}:*`),
      this.del(`session:stats:${userId}`)
    ])
  }

  // Rate limiting support
  static async incrementRateLimit(key: string, windowSeconds: number): Promise<{ count: number; isFirst: boolean }> {
    if (this.isDisabled) {
      logger.warn({ key }, 'Redis disabled, rate limiting bypassed')
      return { count: 0, isFirst: true }
    }

    try {
      const multi = this.client.multi()
      multi.incr(key)
      multi.expire(key, windowSeconds)
      const results = await multi.exec()
      
      const count = results?.[0]?.[1] as number || 0
      const isFirst = count === 1

      logger.debug({ key, count, windowSeconds, isFirst }, 'Rate limit incremented')
      return { count, isFirst }
    } catch (error) {
      logger.warn({ error, key }, 'Rate limit increment failed, allowing request')
      return { count: 0, isFirst: true }
    }
  }

  // Real-time features support
  static async publishMessage(channel: string, message: any): Promise<void> {
    if (this.isDisabled) {
      logger.warn({ channel }, 'Redis disabled, message not published')
      return
    }

    try {
      await this.client.publish(channel, JSON.stringify(message))
      logger.debug({ channel }, 'Message published')
    } catch (error) {
      logger.warn({ error, channel }, 'Message publish failed')
    }
  }

  static async addToSet(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.isDisabled) {
      return
    }

    try {
      await this.client.sadd(key, value)
      if (ttlSeconds) {
        await this.client.expire(key, ttlSeconds)
      }
      logger.debug({ key, value }, 'Added to set')
    } catch (error) {
      logger.warn({ error, key, value }, 'Add to set failed')
    }
  }

  static async removeFromSet(key: string, value: string): Promise<void> {
    if (this.isDisabled) {
      return
    }

    try {
      await this.client.srem(key, value)
      logger.debug({ key, value }, 'Removed from set')
    } catch (error) {
      logger.warn({ error, key, value }, 'Remove from set failed')
    }
  }

  static async getSetMembers(key: string): Promise<string[]> {
    if (this.isDisabled) {
      return []
    }

    try {
      return await this.client.smembers(key)
    } catch (error) {
      logger.warn({ error, key }, 'Get set members failed')
      return []
    }
  }

  // Health check
  static async healthCheck(): Promise<{ status: 'healthy' | 'unhealthy'; latency?: number }> {
    if (this.isDisabled) {
      return { status: 'healthy' } // Consider disabled as healthy
    }

    try {
      const start = Date.now()
      await this.client.ping()
      const latency = Date.now() - start
      
      return { status: 'healthy', latency }
    } catch (error) {
      logger.error({ error }, 'Redis health check failed')
      return { status: 'unhealthy' }
    }
  }

  // Graceful shutdown
  static async disconnect(): Promise<void> {
    try {
      await this.client.quit()
      logger.info('Redis disconnected gracefully')
    } catch (error) {
      logger.warn({ error }, 'Redis disconnect failed')
    }
  }
}

export default RedisService