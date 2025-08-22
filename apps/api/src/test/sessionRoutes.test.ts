import request from 'supertest'
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll } from '@jest/globals'
import app from '../app.js'
import { PrismaClient } from '@prisma/client'
import RedisService from '../services/redisService.js'
import jwt from 'jsonwebtoken'

const prisma = new PrismaClient()

// Test user data
const testUser = {
  id: 'test-user-id',
  email: 'test@example.com',
  firstName: 'Test',
  lastName: 'User'
}

// Helper to create JWT token
const createTestToken = (userId: string) => {
  return jwt.sign(
    { userId, email: testUser.email },
    process.env.JWT_SECRET || 'test-secret',
    { expiresIn: '1h' }
  )
}

// Test session data
const validSessionData = {
  tabTitle: 'Stairway to Heaven',
  tabArtist: 'Led Zeppelin',
  accuracy: 0.85,
  timingCategory: 'on-time' as const,
  avgTimingOffset: 12.5,
  totalNotesPlayed: 120,
  correctNotes: 102,
  incorrectNotes: 15,
  missedNotes: 3,
  mistakeTimestamps: [
    {
      timestamp: 1234567890,
      type: 'pitch' as const,
      expected: 'E4',
      actual: 'F4',
      measure: 1,
      beat: 2,
      confidence: 0.9
    },
    {
      timestamp: 1234567950,
      type: 'timing' as const,
      expected: 'G4',
      actual: 'G4',
      measure: 1,
      beat: 3,
      confidence: 0.8
    }
  ],
  sessionDuration: 180,
  bpm: 72,
  practiceMode: 'metronome' as const,
  difficulty: 3
}

describe('Session Routes Integration Tests', () => {
  let authToken: string
  let createdSessionId: string

  beforeAll(async () => {
    // Create test user
    await prisma.user.upsert({
      where: { id: testUser.id },
      update: {},
      create: {
        ...testUser,
        subscriptionStatus: 'active',
        plan: 'premium'
      }
    })

    authToken = createTestToken(testUser.id)
  })

  afterAll(async () => {
    // Cleanup
    await prisma.playbackSession.deleteMany({ where: { userId: testUser.id } })
    await prisma.user.delete({ where: { id: testUser.id } })
    await prisma.$disconnect()
    await RedisService.disconnect()
  })

  beforeEach(() => {
    // Reset any test state
  })

  afterEach(async () => {
    // Clear Redis cache between tests
    await RedisService.deletePattern('*')
  })

  describe('POST /api/sessions', () => {
    it('should create a new session successfully', async () => {
      const response = await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(validSessionData)
        .expect(201)

      expect(response.body).toMatchObject({
        message: 'Session created successfully',
        data: expect.objectContaining({
          id: expect.any(String),
          userId: testUser.id,
          tabTitle: validSessionData.tabTitle,
          tabArtist: validSessionData.tabArtist,
          accuracy: validSessionData.accuracy,
          timingCategory: validSessionData.timingCategory
        })
      })

      createdSessionId = response.body.data.id

      // Verify in database
      const dbSession = await prisma.playbackSession.findUnique({
        where: { id: createdSessionId }
      })
      expect(dbSession).not.toBeNull()
      expect(dbSession?.userId).toBe(testUser.id)
    })

    it('should reject session creation without authentication', async () => {
      await request(app)
        .post('/api/sessions')
        .send(validSessionData)
        .expect(401)
    })

    it('should reject session creation with invalid data', async () => {
      const invalidData = {
        ...validSessionData,
        accuracy: 1.5, // Invalid: > 1.0
        totalNotesPlayed: -1 // Invalid: negative
      }

      await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(invalidData)
        .expect(400)
    })

    it('should reject session creation for free users', async () => {
      // Create free user
      const freeUser = {
        id: 'free-user-id',
        email: 'free@example.com',
        firstName: 'Free',
        lastName: 'User',
        plan: 'free'
      }

      await prisma.user.create({ data: freeUser })
      const freeToken = createTestToken(freeUser.id)

      await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${freeToken}`)
        .send(validSessionData)
        .expect(403) // Assuming requirePaidUser middleware returns 403

      // Cleanup
      await prisma.user.delete({ where: { id: freeUser.id } })
    })

    it('should validate mistake timestamps structure', async () => {
      const invalidMistakeData = {
        ...validSessionData,
        mistakeTimestamps: [
          {
            timestamp: 'invalid', // Should be number
            type: 'invalid-type' // Should be 'pitch' | 'timing' | 'missed'
          }
        ]
      }

      await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(invalidMistakeData)
        .expect(400)
    })
  })

  describe('GET /api/sessions/:id', () => {
    beforeEach(async () => {
      // Create a session for testing
      const response = await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(validSessionData)
      
      createdSessionId = response.body.data.id
    })

    it('should retrieve session successfully', async () => {
      const response = await request(app)
        .get(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      expect(response.body.data).toMatchObject({
        id: createdSessionId,
        userId: testUser.id,
        tabTitle: validSessionData.tabTitle,
        mistakeTimestamps: validSessionData.mistakeTimestamps
      })
    })

    it('should return 404 for non-existent session', async () => {
      await request(app)
        .get('/api/sessions/non-existent-id')
        .set('Cookie', `token=${authToken}`)
        .expect(404)
    })

    it('should not allow access to other users sessions', async () => {
      // Create another user
      const otherUser = {
        id: 'other-user-id',
        email: 'other@example.com',
        firstName: 'Other',
        lastName: 'User',
        subscriptionStatus: 'active',
        plan: 'premium'
      }

      await prisma.user.create({ data: otherUser })
      const otherToken = createTestToken(otherUser.id)

      await request(app)
        .get(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${otherToken}`)
        .expect(404) // Should not find session for different user

      // Cleanup
      await prisma.user.delete({ where: { id: otherUser.id } })
    })
  })

  describe('GET /api/sessions', () => {
    beforeEach(async () => {
      // Create multiple sessions for testing
      const sessionPromises = Array.from({ length: 5 }, (_, i) => 
        request(app)
          .post('/api/sessions')
          .set('Cookie', `token=${authToken}`)
          .send({
            ...validSessionData,
            tabTitle: `Test Song ${i + 1}`,
            accuracy: 0.5 + (i * 0.1), // Varying accuracy
            sessionDuration: 60 + (i * 30)
          })
      )

      await Promise.all(sessionPromises)
    })

    it('should retrieve user sessions with pagination', async () => {
      const response = await request(app)
        .get('/api/sessions?page=1&limit=3')
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      expect(response.body.data).toHaveLength(3)
      expect(response.body.pagination).toMatchObject({
        page: 1,
        limit: 3,
        total: expect.any(Number),
        totalPages: expect.any(Number),
        hasNext: expect.any(Boolean),
        hasPrev: false
      })
    })

    it('should filter sessions by accuracy', async () => {
      const response = await request(app)
        .get('/api/sessions?minAccuracy=0.8')
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      // All returned sessions should have accuracy >= 0.8
      response.body.data.forEach((session: any) => {
        expect(session.accuracy).toBeGreaterThanOrEqual(0.8)
      })
    })

    it('should sort sessions by different fields', async () => {
      const response = await request(app)
        .get('/api/sessions?sortBy=accuracy&sortOrder=desc')
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      const accuracies = response.body.data.map((s: any) => s.accuracy)
      
      // Check if sorted in descending order
      for (let i = 1; i < accuracies.length; i++) {
        expect(accuracies[i]).toBeLessThanOrEqual(accuracies[i - 1])
      }
    })

    it('should filter by practice mode', async () => {
      const response = await request(app)
        .get('/api/sessions?practiceMode=metronome')
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      response.body.data.forEach((session: any) => {
        expect(session.practiceMode).toBe('metronome')
      })
    })
  })

  describe('GET /api/sessions/stats', () => {
    beforeEach(async () => {
      // Create sessions with varying performance
      const sessionData = [
        { ...validSessionData, accuracy: 0.7, sessionDuration: 120 },
        { ...validSessionData, accuracy: 0.8, sessionDuration: 150 },
        { ...validSessionData, accuracy: 0.9, sessionDuration: 180 }
      ]

      for (const data of sessionData) {
        await request(app)
          .post('/api/sessions')
          .set('Cookie', `token=${authToken}`)
          .send(data)
      }
    })

    it('should retrieve user session statistics', async () => {
      const response = await request(app)
        .get('/api/sessions/stats')
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      expect(response.body.data).toMatchObject({
        totalSessions: expect.any(Number),
        avgAccuracy: expect.any(Number),
        totalPracticeTime: expect.any(Number),
        improvementTrend: expect.stringMatching(/improving|declining|stable/),
        favoriteMode: expect.any(String),
        recentSessions: expect.any(Array)
      })

      expect(response.body.data.totalSessions).toBeGreaterThan(0)
      expect(response.body.data.avgAccuracy).toBeGreaterThanOrEqual(0)
      expect(response.body.data.avgAccuracy).toBeLessThanOrEqual(1)
    })

    it('should cache statistics results', async () => {
      // First request
      const start1 = Date.now()
      await request(app)
        .get('/api/sessions/stats')
        .set('Cookie', `token=${authToken}`)
        .expect(200)
      const duration1 = Date.now() - start1

      // Second request should be faster (cached)
      const start2 = Date.now()
      await request(app)
        .get('/api/sessions/stats')
        .set('Cookie', `token=${authToken}`)
        .expect(200)
      const duration2 = Date.now() - start2

      // Cache hit should be faster (though this is a bit flaky)
      expect(duration2).toBeLessThanOrEqual(duration1)
    })
  })

  describe('DELETE /api/sessions/:id', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(validSessionData)
      
      createdSessionId = response.body.data.id
    })

    it('should delete session successfully', async () => {
      await request(app)
        .delete(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      // Verify deletion
      const dbSession = await prisma.playbackSession.findUnique({
        where: { id: createdSessionId }
      })
      expect(dbSession).toBeNull()
    })

    it('should return 404 for non-existent session', async () => {
      await request(app)
        .delete('/api/sessions/non-existent-id')
        .set('Cookie', `token=${authToken}`)
        .expect(404)
    })

    it('should not allow deleting other users sessions', async () => {
      const otherUser = {
        id: 'other-user-id-2',
        email: 'other2@example.com',
        firstName: 'Other',
        lastName: 'User2',
        subscriptionStatus: 'active',
        plan: 'premium'
      }

      await prisma.user.create({ data: otherUser })
      const otherToken = createTestToken(otherUser.id)

      await request(app)
        .delete(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${otherToken}`)
        .expect(404)

      // Verify session still exists
      const dbSession = await prisma.playbackSession.findUnique({
        where: { id: createdSessionId }
      })
      expect(dbSession).not.toBeNull()

      // Cleanup
      await prisma.user.delete({ where: { id: otherUser.id } })
    })
  })

  describe('Rate Limiting', () => {
    it('should enforce rate limits on session creation', async () => {
      const requests = Array.from({ length: 12 }, () =>
        request(app)
          .post('/api/sessions')
          .set('Cookie', `token=${authToken}`)
          .send(validSessionData)
      )

      const responses = await Promise.all(requests)
      
      // Some requests should be rate limited (429)
      const rateLimitedResponses = responses.filter(r => r.status === 429)
      expect(rateLimitedResponses.length).toBeGreaterThan(0)
    })
  })

  describe('Redis Caching', () => {
    beforeEach(async () => {
      const response = await request(app)
        .post('/api/sessions')
        .set('Cookie', `token=${authToken}`)
        .send(validSessionData)
      
      createdSessionId = response.body.data.id
    })

    it('should cache session details', async () => {
      // First request should miss cache and populate it
      await request(app)
        .get(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${authToken}`)
        .expect(200)

      // Check if session is cached
      const cached = await RedisService.getCachedSessionDetail(createdSessionId)
      expect(cached).not.toBeNull()
      expect(cached.id).toBe(createdSessionId)
    })

    it('should invalidate cache when session is deleted', async () => {
      // First, cache the session
      await request(app)
        .get(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${authToken}`)

      // Verify it's cached
      let cached = await RedisService.getCachedSessionDetail(createdSessionId)
      expect(cached).not.toBeNull()

      // Delete the session
      await request(app)
        .delete(`/api/sessions/${createdSessionId}`)
        .set('Cookie', `token=${authToken}`)

      // Cache should be cleared
      cached = await RedisService.getCachedSessionDetail(createdSessionId)
      expect(cached).toBeNull()
    })
  })
});