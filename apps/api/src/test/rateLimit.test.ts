import request from 'supertest'
import express from 'express'
import RedisMock from 'ioredis-mock'
import { rateLimit, keyExtractors } from '../middleware/rateLimit'

// Mock the Redis module to use ioredis-mock
jest.mock('@sserafy/redis', () => {
  const redisMock = new RedisMock()
  
  return {
    redis: redisMock,
    keyRate: (route: string, id: string, windowStart: number) => 
      `rate:${route}:${id}:${windowStart}`
  }
})

// Create test app
function createTestApp() {
  const app = express()
  
  // Test route with rate limiting
  app.get('/test-basic', 
    rateLimit({
      windowSec: 60,
      max: 3,
      keyFromReq: keyExtractors.byIP
    }),
    (req, res) => {
      res.json({ success: true, ip: req.ip })
    }
  )

  // Test route with custom key extractor
  app.get('/test-custom',
    rateLimit({
      windowSec: 10,
      max: 2,
      keyFromReq: (req) => req.headers['x-test-id'] as string || 'default'
    }),
    (req, res) => {
      res.json({ success: true })
    }
  )

  // Test route with custom message
  app.get('/test-message',
    rateLimit({
      windowSec: 60,
      max: 1,
      keyFromReq: keyExtractors.byIP,
      message: 'Custom rate limit message'
    }),
    (req, res) => {
      res.json({ success: true })
    }
  )

  return app
}

describe('Rate Limiter Middleware', () => {
  let app: express.Application
  let redisMock: RedisMock

  beforeEach(async () => {
    app = createTestApp()
    // Get fresh redis mock instance
    const { redis } = await import('@sserafy/redis')
    redisMock = redis as RedisMock
    await redisMock.flushall()
  })

  afterEach(async () => {
    await redisMock.flushall()
  })

  describe('Basic Rate Limiting', () => {
    it('should allow requests under the limit', async () => {
      // Make 3 requests (limit is 3)
      for (let i = 0; i < 3; i++) {
        const response = await request(app)
          .get('/test-basic')
          .expect(200)

        expect(response.body.success).toBe(true)
        expect(response.headers['x-ratelimit-limit']).toBe('3')
        expect(response.headers['x-ratelimit-remaining']).toBe((2 - i).toString())
        expect(response.headers['x-ratelimit-window']).toBe('60')
        expect(response.headers['x-ratelimit-reset']).toBeDefined()
      }
    })

    it('should block requests over the limit', async () => {
      // Make 3 requests to reach the limit
      for (let i = 0; i < 3; i++) {
        await request(app).get('/test-basic').expect(200)
      }

      // 4th request should be blocked
      const response = await request(app)
        .get('/test-basic')
        .expect(429)

      expect(response.body.error).toBe('Too many requests')
      expect(response.body.limit).toBe(3)
      expect(response.body.window).toBe(60)
      expect(response.headers['x-ratelimit-remaining']).toBe('0')
    })

    it('should reset counter in new window', async () => {
      // Mock time to control window boundaries
      const originalDateNow = Date.now
      const baseTime = 1000000000000 // Fixed timestamp

      Date.now = jest.fn(() => baseTime)

      // Make 3 requests to reach limit
      for (let i = 0; i < 3; i++) {
        await request(app).get('/test-basic').expect(200)
      }

      // Should be blocked
      await request(app).get('/test-basic').expect(429)

      // Move to next window (60 seconds later)
      Date.now = jest.fn(() => baseTime + 61000)

      // Should be allowed again
      const response = await request(app)
        .get('/test-basic')
        .expect(200)

      expect(response.body.success).toBe(true)
      expect(response.headers['x-ratelimit-remaining']).toBe('2')

      // Restore original Date.now
      Date.now = originalDateNow
    })
  })

  describe('Custom Key Extractors', () => {
    it('should use custom key extractor', async () => {
      // Two different test IDs should have separate limits
      await request(app)
        .get('/test-custom')
        .set('x-test-id', 'user1')
        .expect(200)

      await request(app)
        .get('/test-custom')
        .set('x-test-id', 'user1')
        .expect(200)

      // user1 should be at limit
      await request(app)
        .get('/test-custom')
        .set('x-test-id', 'user1')
        .expect(429)

      // user2 should still be allowed
      await request(app)
        .get('/test-custom')
        .set('x-test-id', 'user2')
        .expect(200)
    })
  })

  describe('Custom Messages', () => {
    it('should use custom error message', async () => {
      // Reach limit
      await request(app).get('/test-message').expect(200)

      // Should get custom message
      const response = await request(app)
        .get('/test-message')
        .expect(429)

      expect(response.body.error).toBe('Custom rate limit message')
    })
  })

  describe('Redis Error Handling', () => {
    it('should fail open when Redis is unavailable', async () => {
      // Simulate Redis error by closing connection
      await redisMock.disconnect()

      // Requests should still succeed (fail open)
      const response = await request(app)
        .get('/test-basic')
        .expect(200)

      expect(response.body.success).toBe(true)
      // Headers should still be present with permissive values
      expect(response.headers['x-ratelimit-limit']).toBe('3')
    })
  })

  describe('Rate Limit Headers', () => {
    it('should include proper rate limit headers', async () => {
      const response = await request(app)
        .get('/test-basic')
        .expect(200)

      expect(response.headers['x-ratelimit-limit']).toBe('3')
      expect(response.headers['x-ratelimit-remaining']).toBe('2')
      expect(response.headers['x-ratelimit-window']).toBe('60')
      expect(response.headers['x-ratelimit-reset']).toMatch(/^\d+$/)
    })

    it('should update remaining count correctly', async () => {
      // First request
      let response = await request(app)
        .get('/test-basic')
        .expect(200)
      expect(response.headers['x-ratelimit-remaining']).toBe('2')

      // Second request
      response = await request(app)
        .get('/test-basic')
        .expect(200)
      expect(response.headers['x-ratelimit-remaining']).toBe('1')

      // Third request
      response = await request(app)
        .get('/test-basic')
        .expect(200)
      expect(response.headers['x-ratelimit-remaining']).toBe('0')

      // Fourth request (blocked)
      response = await request(app)
        .get('/test-basic')
        .expect(429)
      expect(response.headers['x-ratelimit-remaining']).toBe('0')
    })
  })

  describe('Window Alignment', () => {
    it('should align windows to fixed boundaries', async () => {
      // This test ensures that rate limit windows are aligned to fixed time boundaries
      // rather than sliding from first request
      
      const originalDateNow = Date.now
      
      // Start at 30 seconds into a minute (window should still be aligned to minute boundary)
      const baseTime = Math.floor(Date.now() / 1000) * 1000
      const windowStart = Math.floor(baseTime / 60000) * 60000
      
      Date.now = jest.fn(() => baseTime + 30000) // 30 seconds into window

      await request(app).get('/test-basic').expect(200)

      // Move to 90 seconds (30 seconds into next window)
      Date.now = jest.fn(() => baseTime + 90000)

      // Should be in new window, counter reset
      const response = await request(app)
        .get('/test-basic')
        .expect(200)

      expect(response.headers['x-ratelimit-remaining']).toBe('2')

      Date.now = originalDateNow
    })
  })
})