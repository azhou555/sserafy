import request from 'supertest'
import express from 'express'
import RedisMock from 'ioredis-mock'

// Mock the Redis module to use ioredis-mock for integration tests
jest.mock('@sserafy/redis', () => {
  const redisMock = new RedisMock()
  
  return {
    redis: redisMock,
    keyRate: (route: string, id: string, windowStart: number) => 
      `rate:${route}:${id}:${windowStart}`,
    healthCheck: async () => ({ ok: true, info: { status: 'mocked' } })
  }
})

// Import after mocking
import { rateLimit, keyExtractors } from '../middleware/rateLimit'

// Create a minimal app similar to the main API
function createTestServer() {
  const app = express()
  
  // Apply the same rate limit configuration as /test/rl
  app.get('/test/rl', 
    rateLimit({
      windowSec: 60,     // 1 minute window
      max: 5,            // 5 requests max
      keyFromReq: keyExtractors.byIP,
      message: 'Rate limit test exceeded'
    }),
    (req, res) => {
      res.json({ 
        message: 'Rate limit test successful',
        timestamp: new Date().toISOString()
      })
    }
  )

  return app
}

describe('Rate Limiter Integration (/test/rl)', () => {
  let app: express.Application
  let redisMock: RedisMock

  beforeEach(async () => {
    app = createTestServer()
    const { redis } = await import('@sserafy/redis')
    redisMock = redis as RedisMock
    await redisMock.flushall()
  })

  afterEach(async () => {
    await redisMock.flushall()
  })

  it('should allow requests under the limit (5 requests)', async () => {
    // Make 5 requests (at the limit)
    for (let i = 0; i < 5; i++) {
      const response = await request(app)
        .get('/test/rl')
        .expect(200)

      expect(response.body.message).toBe('Rate limit test successful')
      expect(response.body.timestamp).toBeDefined()
      expect(response.headers['x-ratelimit-limit']).toBe('5')
      expect(response.headers['x-ratelimit-remaining']).toBe((4 - i).toString())
      expect(response.headers['x-ratelimit-window']).toBe('60')
    }
  })

  it('should return 429 after exceeding 5 requests', async () => {
    // Make 5 requests to reach the limit
    for (let i = 0; i < 5; i++) {
      await request(app).get('/test/rl').expect(200)
    }

    // 6th request should be blocked with custom message
    const response = await request(app)
      .get('/test/rl')
      .expect(429)

    expect(response.body.error).toBe('Rate limit test exceeded')
    expect(response.body.limit).toBe(5)
    expect(response.body.window).toBe(60)
    expect(response.body.resetTime).toBeDefined()
    expect(response.headers['x-ratelimit-remaining']).toBe('0')
  })

  it('should reset in new window', async () => {
    const originalDateNow = Date.now
    const baseTime = 1000000000000 // Fixed timestamp

    Date.now = jest.fn(() => baseTime)

    // Exhaust the limit
    for (let i = 0; i < 5; i++) {
      await request(app).get('/test/rl').expect(200)
    }

    // Should be blocked
    await request(app).get('/test/rl').expect(429)

    // Move to next window (61 seconds later to ensure new window)
    Date.now = jest.fn(() => baseTime + 61000)

    // Should be allowed again
    const response = await request(app)
      .get('/test/rl')
      .expect(200)

    expect(response.body.message).toBe('Rate limit test successful')
    expect(response.headers['x-ratelimit-remaining']).toBe('4')

    Date.now = originalDateNow
  })

  it('should handle multiple concurrent requests correctly', async () => {
    // Make 3 concurrent requests
    const promises = Array(3).fill(0).map(() => 
      request(app).get('/test/rl')
    )

    const responses = await Promise.all(promises)

    // All should succeed
    responses.forEach(response => {
      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Rate limit test successful')
    })

    // Make 2 more to reach limit
    await request(app).get('/test/rl').expect(200)
    await request(app).get('/test/rl').expect(200)

    // Next should be blocked
    await request(app).get('/test/rl').expect(429)
  })

  it('should provide accurate rate limit headers throughout the window', async () => {
    const responses = []

    // Make 3 requests and collect headers
    for (let i = 0; i < 3; i++) {
      const response = await request(app).get('/test/rl').expect(200)
      responses.push(response)
    }

    // Check headers progression
    expect(responses[0].headers['x-ratelimit-remaining']).toBe('4')
    expect(responses[1].headers['x-ratelimit-remaining']).toBe('3')
    expect(responses[2].headers['x-ratelimit-remaining']).toBe('2')

    // All should have same reset time (within same window)
    const resetTimes = responses.map(r => r.headers['x-ratelimit-reset'])
    expect(resetTimes[0]).toBe(resetTimes[1])
    expect(resetTimes[1]).toBe(resetTimes[2])
  })
})