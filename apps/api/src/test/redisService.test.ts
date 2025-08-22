import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals'
import RedisService from '../services/redisService.js'
import { getRedisClient } from '../lib/redis.js'

describe('RedisService', () => {
  const testKeyPrefix = 'test:'
  const testKey = `${testKeyPrefix}sample`
  const testValue = { id: '123', name: 'test', value: 42 }

  beforeAll(async () => {
    // Ensure Redis is connected
    const client = getRedisClient()
    await client.connect().catch(() => {
      // Already connected or connection failed
    })
  })

  afterAll(async () => {
    await RedisService.disconnect()
  })

  beforeEach(async () => {
    // Clean up test keys before each test
    await RedisService.deletePattern(`${testKeyPrefix}*`)
  })

  afterEach(async () => {
    // Clean up test keys after each test
    await RedisService.deletePattern(`${testKeyPrefix}*`)
  })

  describe('basic operations', () => {
    it('should set and get values', async () => {
      await RedisService.set(testKey, testValue)
      const retrieved = await RedisService.get(testKey)
      
      expect(retrieved).toEqual(testValue)
    })

    it('should return null for non-existent keys', async () => {
      const result = await RedisService.get('non-existent-key')
      expect(result).toBeNull()
    })

    it('should set values with TTL', async () => {
      await RedisService.setWithTTL(testKey, testValue, 1) // 1 second TTL
      
      // Should exist immediately
      const immediate = await RedisService.get(testKey)
      expect(immediate).toEqual(testValue)
      
      // Should expire after TTL
      await new Promise(resolve => setTimeout(resolve, 1100))
      const expired = await RedisService.get(testKey)
      expect(expired).toBeNull()
    })

    it('should delete keys', async () => {
      await RedisService.set(testKey, testValue)
      
      // Verify it exists
      let value = await RedisService.get(testKey)
      expect(value).toEqual(testValue)
      
      // Delete it
      await RedisService.del(testKey)
      
      // Verify it's gone
      value = await RedisService.get(testKey)
      expect(value).toBeNull()
    })

    it('should check key existence', async () => {
      // Key should not exist initially
      let exists = await RedisService.exists(testKey)
      expect(exists).toBe(false)
      
      // Set the key
      await RedisService.set(testKey, testValue)
      
      // Key should now exist
      exists = await RedisService.exists(testKey)
      expect(exists).toBe(true)
    })

    it('should increment counters', async () => {
      const counterKey = `${testKeyPrefix}counter`
      
      // First increment should set to 1
      let count = await RedisService.incr(counterKey)
      expect(count).toBe(1)
      
      // Second increment should set to 2
      count = await RedisService.incr(counterKey)
      expect(count).toBe(2)
    })

    it('should set expiry on existing keys', async () => {
      await RedisService.set(testKey, testValue)
      await RedisService.expire(testKey, 1) // 1 second
      
      // Should exist immediately
      let value = await RedisService.get(testKey)
      expect(value).toEqual(testValue)
      
      // Should expire
      await new Promise(resolve => setTimeout(resolve, 1100))
      value = await RedisService.get(testKey)
      expect(value).toBeNull()
    })
  })

  describe('pattern operations', () => {
    it('should delete keys by pattern', async () => {
      const keys = [`${testKeyPrefix}1`, `${testKeyPrefix}2`, `${testKeyPrefix}3`]
      
      // Set multiple keys
      for (const key of keys) {
        await RedisService.set(key, { value: key })
      }
      
      // Verify they exist
      for (const key of keys) {
        const value = await RedisService.get(key)
        expect(value).not.toBeNull()
      }
      
      // Delete by pattern
      await RedisService.deletePattern(`${testKeyPrefix}*`)
      
      // Verify they're gone
      for (const key of keys) {
        const value = await RedisService.get(key)
        expect(value).toBeNull()
      }
    })
  })

  describe('session-specific caching', () => {
    const sessionId = 'test-session-123'
    const userId = 'test-user-456'
    const sessionData = {
      id: sessionId,
      userId,
      accuracy: 0.85,
      mistakes: []
    }

    it('should cache and retrieve session details', async () => {
      await RedisService.cacheSessionDetail(sessionId, sessionData)
      const cached = await RedisService.getCachedSessionDetail(sessionId)
      
      expect(cached).toEqual(sessionData)
    })

    it('should cache user sessions with query hash', async () => {
      const queryHash = 'query123'
      const sessionsData = {
        sessions: [sessionData],
        pagination: { page: 1, total: 1 }
      }

      await RedisService.cacheUserSessions(userId, queryHash, sessionsData)
      const cached = await RedisService.getCachedUserSessions(userId, queryHash)
      
      expect(cached).toEqual(sessionsData)
    })

    it('should cache and retrieve session stats', async () => {
      const statsData = {
        totalSessions: 10,
        avgAccuracy: 0.82,
        improvementTrend: 'improving'
      }

      await RedisService.cacheSessionStats(userId, statsData)
      const cached = await RedisService.getCachedSessionStats(userId)
      
      expect(cached).toEqual(statsData)
    })

    it('should invalidate user session cache', async () => {
      const queryHash = 'query123'
      const sessionsData = { sessions: [], pagination: {} }
      const statsData = { totalSessions: 0 }

      // Cache data
      await RedisService.cacheUserSessions(userId, queryHash, sessionsData)
      await RedisService.cacheSessionStats(userId, statsData)
      
      // Verify cached
      expect(await RedisService.getCachedUserSessions(userId, queryHash)).toEqual(sessionsData)
      expect(await RedisService.getCachedSessionStats(userId)).toEqual(statsData)
      
      // Invalidate
      await RedisService.invalidateUserSessionCache(userId)
      
      // Verify cleared
      expect(await RedisService.getCachedUserSessions(userId, queryHash)).toBeNull()
      expect(await RedisService.getCachedSessionStats(userId)).toBeNull()
    })
  })

  describe('rate limiting', () => {
    const rateLimitKey = `${testKeyPrefix}rate-limit`

    it('should increment rate limit counter', async () => {
      const windowSeconds = 60

      const result1 = await RedisService.incrementRateLimit(rateLimitKey, windowSeconds)
      expect(result1.count).toBe(1)
      expect(result1.isFirst).toBe(true)

      const result2 = await RedisService.incrementRateLimit(rateLimitKey, windowSeconds)
      expect(result2.count).toBe(2)
      expect(result2.isFirst).toBe(false)
    })

    it('should reset rate limit counter after window', async () => {
      const windowSeconds = 1

      await RedisService.incrementRateLimit(rateLimitKey, windowSeconds)
      
      // Wait for window to expire
      await new Promise(resolve => setTimeout(resolve, 1100))
      
      const result = await RedisService.incrementRateLimit(rateLimitKey, windowSeconds)
      expect(result.count).toBe(1)
      expect(result.isFirst).toBe(true)
    })
  })

  describe('set operations', () => {
    const setKey = `${testKeyPrefix}set`

    it('should add and retrieve set members', async () => {
      await RedisService.addToSet(setKey, 'member1')
      await RedisService.addToSet(setKey, 'member2')

      const members = await RedisService.getSetMembers(setKey)
      expect(members).toContain('member1')
      expect(members).toContain('member2')
      expect(members).toHaveLength(2)
    })

    it('should remove set members', async () => {
      await RedisService.addToSet(setKey, 'member1')
      await RedisService.addToSet(setKey, 'member2')

      await RedisService.removeFromSet(setKey, 'member1')

      const members = await RedisService.getSetMembers(setKey)
      expect(members).not.toContain('member1')
      expect(members).toContain('member2')
      expect(members).toHaveLength(1)
    })

    it('should handle set TTL', async () => {
      await RedisService.addToSet(setKey, 'member1', 1) // 1 second TTL

      // Should exist immediately
      let members = await RedisService.getSetMembers(setKey)
      expect(members).toContain('member1')

      // Should expire
      await new Promise(resolve => setTimeout(resolve, 1100))
      members = await RedisService.getSetMembers(setKey)
      expect(members).toHaveLength(0)
    })
  })

  describe('pub/sub operations', () => {
    it('should publish messages without error', async () => {
      const channel = `${testKeyPrefix}channel`
      const message = { type: 'test', data: 'hello' }

      // Should not throw
      await expect(RedisService.publishMessage(channel, message)).resolves.not.toThrow()
    })
  })

  describe('health check', () => {
    it('should report healthy status', async () => {
      const health = await RedisService.healthCheck()
      
      expect(health.status).toBe('healthy')
      expect(health.latency).toBeGreaterThan(0)
    })
  })

  describe('disabled mode', () => {
    beforeEach(() => {
      // Mock disabled state
      process.env.DISABLE_REDIS_CACHE = 'true'
      // Need to reset the static property
      ;(RedisService as any).isDisabled = true
    })

    afterEach(() => {
      delete process.env.DISABLE_REDIS_CACHE
      ;(RedisService as any).isDisabled = false
    })

    it('should handle disabled cache gracefully', async () => {
      await RedisService.set(testKey, testValue)
      const result = await RedisService.get(testKey)
      
      // Should return null when disabled
      expect(result).toBeNull()
    })

    it('should report healthy when disabled', async () => {
      const health = await RedisService.healthCheck()
      expect(health.status).toBe('healthy')
    })

    it('should handle rate limiting when disabled', async () => {
      const result = await RedisService.incrementRateLimit('test-key', 60)
      
      expect(result.count).toBe(0)
      expect(result.isFirst).toBe(true)
    })
  })

  describe('error handling', () => {
    it('should handle Redis errors gracefully', async () => {
      // Disconnect Redis to simulate error
      await getRedisClient().disconnect()

      // Operations should not throw
      await expect(RedisService.get(testKey)).resolves.toBeNull()
      await expect(RedisService.set(testKey, testValue)).resolves.not.toThrow()
      await expect(RedisService.del(testKey)).resolves.not.toThrow()

      // Reconnect for other tests
      await getRedisClient().connect()
    })
  })
});