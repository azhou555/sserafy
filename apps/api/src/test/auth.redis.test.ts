import request from 'supertest'
import express from 'express'
import RedisMock from 'ioredis-mock'
import { AuthController } from '../controllers/authController'
import { validateBody } from '../middleware/validation'
import { rateLimit, keyExtractors } from '../middleware/rateLimit'
import { 
  registerSchema, 
  loginSchema, 
  refreshSchema, 
  logoutSchema 
} from '../schemas/authSchemas'

// Mock Redis
jest.mock('../../../../packages/redis/dist/index.js', () => {
  const redisMock = new RedisMock()
  return {
    redis: redisMock,
    keySessionRT: (jti: string) => `session:rt:${jti}`,
    keyRate: (route: string, id: string, windowStart: number) => 
      `rate:${route}:${id}:${windowStart}`,
    jsonSet: async (key: string, data: any, ttl?: number) => {
      if (ttl) {
        await redisMock.setex(key, ttl, JSON.stringify(data))
      } else {
        await redisMock.set(key, JSON.stringify(data))
      }
    },
    jsonGet: async (key: string) => {
      const value = await redisMock.get(key)
      return value ? JSON.parse(value) : null
    },
    del: async (key: string) => redisMock.del(key),
    TTL: {
      SESSION_RT: 2592000, // 30 days
    }
  }
})

// Mock Prisma
const mockUser = {
  id: 'user_123',
  email: 'test@example.com',
  passwordHash: '$2a$12$hash', // Mocked hash
  firstName: 'John',
  lastName: 'Doe',
  preferences: { darkMode: false, defaultNotation: 'both' },
  createdAt: new Date(),
  updatedAt: new Date(),
  provider: null,
  googleId: null,
  stripeCustomerId: null,
  subscriptionStatus: null,
  plan: null
}

jest.mock('../lib/db.js', () => ({
  db: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    }
  }
}))

// Mock bcrypt
jest.mock('bcryptjs', () => ({
  hash: jest.fn().mockResolvedValue('$2a$12$hashedpassword'),
  compare: jest.fn().mockResolvedValue(true),
}))

// Create test app
function createTestApp() {
  const app = express()
  app.use(express.json())

  // Auth rate limit
  const authRateLimit = rateLimit({
    windowSec: 900,
    max: 5,
    keyFromReq: keyExtractors.byUserOrIP,
    message: 'Too many authentication attempts. Please try again later.'
  })

  // Routes
  app.post('/auth/register', 
    authRateLimit, 
    validateBody(registerSchema), 
    AuthController.register
  )
  
  app.post('/auth/login', 
    authRateLimit, 
    validateBody(loginSchema), 
    AuthController.login
  )
  
  app.post('/auth/refresh', 
    validateBody(refreshSchema), 
    AuthController.refresh
  )
  
  app.post('/auth/logout', 
    validateBody(logoutSchema), 
    AuthController.logout
  )

  return app
}

describe('Auth with Redis Integration', () => {
  let app: express.Application
  let redisMock: typeof RedisMock
  let mockDb: any

  beforeEach(async () => {
    app = createTestApp()
    
    // Get mocked instances
    const { redis } = await import('../../../../packages/redis/dist/index.js')
    const { db } = await import('../lib/db.js')
    
    redisMock = redis as any
    mockDb = db
    
    await redisMock.flushall()
    jest.clearAllMocks()
  })

  afterEach(async () => {
    await redisMock.flushall()
  })

  describe('POST /auth/register', () => {
    it('should register a new user successfully', async () => {
      mockDb.user.findUnique.mockResolvedValue(null) // No existing user
      mockDb.user.create.mockResolvedValue(mockUser)

      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
          firstName: 'John',
          lastName: 'Doe'
        })

      expect(response.status).toBe(201)
      expect(response.body.message).toBe('User registered successfully')
      expect(response.body.data.user.email).toBe('test@example.com')
      expect(response.body.data.accessToken).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()

      // Verify user creation
      expect(mockDb.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          email: 'test@example.com',
          passwordHash: expect.any(String),
          firstName: 'John',
          lastName: 'Doe',
          provider: null
        })
      })
    })

    it('should return 409 if user already exists', async () => {
      mockDb.user.findUnique.mockResolvedValue(mockUser)

      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!'
        })

      expect(response.status).toBe(409)
      expect(response.body.error).toBe('User already exists with this email')
    })

    it('should return 400 for invalid password', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'test@example.com',
          password: 'weak'
        })

      expect(response.status).toBe(400)
      expect(response.body.error).toContain('Password must be at least 8 characters')
    })

    it('should return 400 for invalid email', async () => {
      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'invalid-email',
          password: 'Password123!'
        })

      expect(response.status).toBe(400)
      expect(response.body.error).toContain('Invalid email format')
    })
  })

  describe('POST /auth/login', () => {
    it('should login user with valid credentials', async () => {
      mockDb.user.findUnique.mockResolvedValue(mockUser)

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!'
        })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Login successful')
      expect(response.body.data.user.email).toBe('test@example.com')
      expect(response.body.data.accessToken).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()
    })

    it('should return 401 for invalid email', async () => {
      mockDb.user.findUnique.mockResolvedValue(null)

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'Password123!'
        })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid email or password')
    })

    it('should return 401 for invalid password', async () => {
      const bcrypt = require('bcryptjs')
      bcrypt.compare.mockResolvedValue(false)
      
      mockDb.user.findUnique.mockResolvedValue(mockUser)

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'WrongPassword'
        })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid email or password')
    })
  })

  describe('POST /auth/refresh', () => {
    it('should refresh tokens with valid refresh token', async () => {
      // First, create a session in Redis
      const jti = '123456789'
      const sessionKey = `session:rt:${jti}`
      const sessionData = {
        userId: 'user_123',
        email: 'test@example.com',
        createdAt: Date.now(),
        lastUsed: Date.now()
      }
      
      await redisMock.setex(sessionKey, 2592000, JSON.stringify(sessionData))

      // Mock a valid refresh token
      const jwt = require('jsonwebtoken')
      const refreshToken = jwt.sign(
        {
          userId: 'user_123',
          email: 'test@example.com',
          jti: jti
        },
        process.env.JWT_REFRESH_SECRET || 'test-secret',
        { expiresIn: '30d', jwtid: jti }
      )

      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Tokens refreshed successfully')
      expect(response.body.data.accessToken).toBeDefined()
      expect(response.body.data.refreshToken).toBeDefined()
    })

    it('should return 401 for expired session', async () => {
      const jwt = require('jsonwebtoken')
      const refreshToken = jwt.sign(
        {
          userId: 'user_123',
          email: 'test@example.com',
          jti: 'nonexistent'
        },
        process.env.JWT_REFRESH_SECRET || 'test-secret',
        { expiresIn: '30d', jwtid: 'nonexistent' }
      )

      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken })

      expect(response.status).toBe(401)
      expect(response.body.error).toBe('Invalid or expired refresh token')
    })
  })

  describe('POST /auth/logout', () => {
    it('should logout successfully with valid token', async () => {
      const jti = '123456789'
      const sessionKey = `session:rt:${jti}`
      await redisMock.set(sessionKey, JSON.stringify({ userId: 'user_123' }))

      const jwt = require('jsonwebtoken')
      const refreshToken = jwt.sign(
        { userId: 'user_123', email: 'test@example.com', jti },
        process.env.JWT_REFRESH_SECRET || 'test-secret',
        { jwtid: jti }
      )

      const response = await request(app)
        .post('/auth/logout')
        .send({ refreshToken })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Logout successful')

      // Verify session was deleted
      const sessionExists = await redisMock.get(sessionKey)
      expect(sessionExists).toBeNull()
    })

    it('should logout successfully even with invalid token', async () => {
      const response = await request(app)
        .post('/auth/logout')
        .send({ refreshToken: 'invalid-token' })

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Logout successful')
    })
  })

  describe('Rate Limiting', () => {
    it('should apply rate limiting to login attempts', async () => {
      mockDb.user.findUnique.mockResolvedValue(null)

      // Make 5 requests (at the limit)
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/auth/login')
          .send({
            email: 'test@example.com',
            password: 'password'
          })
      }

      // 6th request should be rate limited
      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password'
        })

      expect(response.status).toBe(429)
      expect(response.body.error).toBe('Too many authentication attempts. Please try again later.')
    })

    it('should apply rate limiting to register attempts', async () => {
      mockDb.user.findUnique.mockResolvedValue(null)

      // Make 5 requests (at the limit)
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/auth/register')
          .send({
            email: `test${i}@example.com`,
            password: 'Password123!'
          })
      }

      // 6th request should be rate limited
      const response = await request(app)
        .post('/auth/register')
        .send({
          email: 'test6@example.com',
          password: 'Password123!'
        })

      expect(response.status).toBe(429)
      expect(response.body.error).toBe('Too many authentication attempts. Please try again later.')
    })
  })

  describe('Redis Session Management', () => {
    it('should create session in Redis on login', async () => {
      mockDb.user.findUnique.mockResolvedValue(mockUser)

      const response = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!'
        })

      expect(response.status).toBe(200)

      // Verify a session was created in Redis
      const keys = await redisMock.keys('session:rt:*')
      expect(keys.length).toBe(1)

      const sessionData = await redisMock.get(keys[0])
      const session = JSON.parse(sessionData)
      expect(session.userId).toBe('user_123')
      expect(session.email).toBe('test@example.com')
    })

    it('should remove session from Redis on logout', async () => {
      // Create session
      const jti = '123456789'
      const sessionKey = `session:rt:${jti}`
      await redisMock.set(sessionKey, JSON.stringify({ userId: 'user_123' }))

      const jwt = require('jsonwebtoken')
      const refreshToken = jwt.sign(
        { userId: 'user_123', email: 'test@example.com', jti },
        process.env.JWT_REFRESH_SECRET || 'test-secret',
        { jwtid: jti }
      )

      // Logout
      await request(app)
        .post('/auth/logout')
        .send({ refreshToken })

      // Verify session was removed
      const sessionExists = await redisMock.get(sessionKey)
      expect(sessionExists).toBeNull()
    })

    it('should rotate JTI on token refresh', async () => {
      // Create initial session
      const oldJti = '123456789'
      const oldSessionKey = `session:rt:${oldJti}`
      await redisMock.setex(oldSessionKey, 2592000, JSON.stringify({
        userId: 'user_123',
        email: 'test@example.com',
        createdAt: Date.now(),
        lastUsed: Date.now()
      }))

      const jwt = require('jsonwebtoken')
      const refreshToken = jwt.sign(
        { userId: 'user_123', email: 'test@example.com', jti: oldJti },
        process.env.JWT_REFRESH_SECRET || 'test-secret',
        { expiresIn: '30d', jwtid: oldJti }
      )

      // Refresh tokens
      const response = await request(app)
        .post('/auth/refresh')
        .send({ refreshToken })

      expect(response.status).toBe(200)

      // Verify old session was removed
      const oldSessionExists = await redisMock.get(oldSessionKey)
      expect(oldSessionExists).toBeNull()

      // Verify new session was created
      const allSessions = await redisMock.keys('session:rt:*')
      expect(allSessions.length).toBe(1)
      expect(allSessions[0]).not.toBe(oldSessionKey)
    })
  })
})