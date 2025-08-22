import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { prisma } from '../lib/db.js'
import { ExternalTabService } from '../services/externalTabService.js'

// Mock external dependencies
vi.mock('../services/externalTabService.js')
const mockExternalTabService = ExternalTabService as any

// Import app after mocking
const { default: app } = await import('../index.js')

describe('Tab Endpoints Integration Tests', () => {
  let testUser: any
  let authToken: string

  beforeEach(async () => {
    // Create test user with premium subscription
    testUser = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        plan: 'premium',
        subscriptionStatus: 'active'
      }
    })

    // Create JWT token for authentication
    authToken = jwt.sign(
      { userId: testUser.id },
      process.env.JWT_ACCESS_SECRET || 'test-secret'
    )

    // Clear mocks
    vi.clearAllMocks()
  })

  afterEach(async () => {
    // Clean up test data
    await prisma.favoriteTab.deleteMany()
    await prisma.user.deleteMany()
  })

  describe('POST /tabs/search', () => {
    it('should search tabs successfully for premium user', async () => {
      const mockSearchResponse = {
        tabs: [
          {
            id: '1',
            title: 'Wonderwall',
            artist: 'Oasis',
            difficulty: 2,
            tabType: 'chords',
            sourceUrl: 'https://example.com/tab1',
            provider: 'ultimate-guitar'
          }
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          hasMore: false
        }
      }

      mockExternalTabService.searchTabs = vi.fn().mockResolvedValue(mockSearchResponse)

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'wonderwall',
          tabType: 'chords'
        })

      expect(response.status).toBe(200)
      expect(response.body.data).toEqual(mockSearchResponse.tabs)
      expect(response.body.pagination).toEqual(mockSearchResponse.pagination)
      expect(mockExternalTabService.searchTabs).toHaveBeenCalledWith({
        query: 'wonderwall',
        tabType: 'chords',
        page: 1,
        limit: 20
      })
    })

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/tabs/search')
        .send({ query: 'test' })

      expect(response.status).toBe(401)
      expect(response.body.error).toContain('authentication')
    })

    it('should require premium subscription', async () => {
      // Create free user
      const freeUser = await prisma.user.create({
        data: {
          email: 'free@example.com',
          passwordHash: 'hashedpassword',
          plan: 'free'
        }
      })

      const freeToken = jwt.sign(
        { userId: freeUser.id },
        process.env.JWT_ACCESS_SECRET || 'test-secret'
      )

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${freeToken}`)
        .send({ query: 'test' })

      expect(response.status).toBe(403)
      expect(response.body.error).toContain('Premium subscription required')
      expect(response.body.code).toBe('PREMIUM_REQUIRED')
    })

    it('should validate search parameters', async () => {
      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({}) // Missing required query

      expect(response.status).toBe(400)
    })

    it('should handle external API errors gracefully', async () => {
      mockExternalTabService.searchTabs = vi.fn().mockRejectedValue(
        new Error('API_ERROR: External service unavailable')
      )

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ query: 'test' })

      expect(response.status).toBe(502)
      expect(response.body.error).toContain('External service temporarily unavailable')
      expect(response.body.code).toBe('EXTERNAL_API_ERROR')
    })

    it('should handle rate limit errors from external API', async () => {
      mockExternalTabService.searchTabs = vi.fn().mockRejectedValue(
        new Error('RATE_LIMIT: Rate limit exceeded')
      )

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ query: 'test' })

      expect(response.status).toBe(429)
      expect(response.body.code).toBe('EXTERNAL_RATE_LIMIT')
    })
  })

  describe('POST /tabs/:id/detail', () => {
    it('should get tab detail successfully', async () => {
      const mockTabDetail = {
        id: '1',
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        tabType: 'chords',
        sourceUrl: 'https://example.com/tab1',
        provider: 'ultimate-guitar',
        content: 'Em7 G D C\nToday is gonna be the day...',
        tuning: 'Standard',
        capo: 2
      }

      mockExternalTabService.getTabDetail = vi.fn().mockResolvedValue(mockTabDetail)

      const response = await request(app)
        .post('/tabs/1/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ provider: 'ultimate-guitar' })

      expect(response.status).toBe(200)
      expect(response.body.data).toEqual(mockTabDetail)
      expect(mockExternalTabService.getTabDetail).toHaveBeenCalledWith('1', 'ultimate-guitar')
    })

    it('should handle non-existent tabs', async () => {
      mockExternalTabService.getTabDetail = vi.fn().mockResolvedValue(null)

      const response = await request(app)
        .post('/tabs/nonexistent/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ provider: 'ultimate-guitar' })

      expect(response.status).toBe(404)
      expect(response.body.error).toBe('Tab not found')
      expect(response.body.code).toBe('TAB_NOT_FOUND')
    })

    it('should require premium subscription', async () => {
      const freeUser = await prisma.user.create({
        data: {
          email: 'free@example.com',
          passwordHash: 'hashedpassword',
          plan: 'free'
        }
      })

      const freeToken = jwt.sign(
        { userId: freeUser.id },
        process.env.JWT_ACCESS_SECRET || 'test-secret'
      )

      const response = await request(app)
        .post('/tabs/1/detail')
        .set('Authorization', `Bearer ${freeToken}`)
        .send({ provider: 'ultimate-guitar' })

      expect(response.status).toBe(403)
      expect(response.body.code).toBe('PREMIUM_REQUIRED')
    })
  })

  describe('GET /tabs/favorites', () => {
    it('should get user favorites', async () => {
      // Create test favorite
      const favorite = await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Test Song',
          artist: 'Test Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/tab1'
        }
      })

      const response = await request(app)
        .get('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(200)
      expect(response.body.data).toHaveLength(1)
      expect(response.body.data[0].id).toBe(favorite.id)
      expect(response.body.data[0].title).toBe('Test Song')
    })

    it('should return empty array for user with no favorites', async () => {
      const response = await request(app)
        .get('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(200)
      expect(response.body.data).toEqual([])
    })

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/tabs/favorites')

      expect(response.status).toBe(401)
    })
  })

  describe('POST /tabs/favorites', () => {
    it('should add tab to favorites', async () => {
      const favoriteData = {
        externalId: '1',
        provider: 'ultimate-guitar',
        title: 'Test Song',
        artist: 'Test Artist',
        tabType: 'tab',
        sourceUrl: 'https://example.com/tab1'
      }

      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send(favoriteData)

      expect(response.status).toBe(201)
      expect(response.body.message).toBe('Tab added to favorites')
      expect(response.body.data.title).toBe(favoriteData.title)
      expect(response.body.data.artist).toBe(favoriteData.artist)

      // Verify it was saved to database
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: response.body.data.id }
      })
      expect(dbFavorite).toBeDefined()
    })

    it('should prevent duplicate favorites', async () => {
      const favoriteData = {
        externalId: '1',
        provider: 'ultimate-guitar',
        title: 'Test Song',
        artist: 'Test Artist',
        tabType: 'tab',
        sourceUrl: 'https://example.com/tab1'
      }

      // Add first favorite
      await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send(favoriteData)

      // Try to add duplicate
      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send(favoriteData)

      expect(response.status).toBe(409)
      expect(response.body.error).toBe('Tab already in favorites')
      expect(response.body.code).toBe('ALREADY_FAVORITED')
    })

    it('should validate favorite data', async () => {
      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send({}) // Missing required fields

      expect(response.status).toBe(400)
    })
  })

  describe('DELETE /tabs/favorites/:id', () => {
    it('should remove favorite', async () => {
      // Create test favorite
      const favorite = await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Test Song',
          artist: 'Test Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/tab1'
        }
      })

      const response = await request(app)
        .delete(`/tabs/favorites/${favorite.id}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(200)
      expect(response.body.message).toBe('Tab removed from favorites')

      // Verify it was deleted
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: favorite.id }
      })
      expect(dbFavorite).toBeNull()
    })

    it('should return 404 for non-existent favorite', async () => {
      const response = await request(app)
        .delete('/tabs/favorites/nonexistent')
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(404)
      expect(response.body.error).toBe('Favorite not found')
      expect(response.body.code).toBe('FAVORITE_NOT_FOUND')
    })

    it('should not allow removing other user\'s favorites', async () => {
      // Create another user and favorite
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@example.com',
          passwordHash: 'hashedpassword'
        }
      })

      const otherFavorite = await prisma.favoriteTab.create({
        data: {
          userId: otherUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Other User Song',
          artist: 'Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/tab1'
        }
      })

      const response = await request(app)
        .delete(`/tabs/favorites/${otherFavorite.id}`)
        .set('Authorization', `Bearer ${authToken}`)

      expect(response.status).toBe(404)
      expect(response.body.code).toBe('FAVORITE_NOT_FOUND')

      // Verify other user's favorite still exists
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: otherFavorite.id }
      })
      expect(dbFavorite).toBeDefined()
    })
  })
})