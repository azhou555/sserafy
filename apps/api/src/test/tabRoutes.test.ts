import request from 'supertest'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import app from '../index'
import { prisma } from '../lib/db'
import { redisService } from '../services/redisService'
import { ExternalTabService } from '../services/externalTabService'

// Mock external dependencies
vi.mock('../services/externalTabService')
vi.mock('../services/redisService')
vi.mock('../lib/db', () => ({
  prisma: {
    favoriteTab: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
      findUnique: vi.fn()
    }
  }
}))

const mockExternalTabService = vi.mocked(ExternalTabService)
const mockRedisService = vi.mocked(redisService)
const mockPrisma = vi.mocked(prisma)

describe('Tab Routes', () => {
  const mockUser = {
    userId: 'user-123',
    email: 'test@example.com'
  }

  const mockTab = {
    id: '1',
    title: 'Wonderwall',
    artist: 'Oasis',
    difficulty: 2,
    tabType: 'chords',
    previewUrl: 'https://example.com/preview1',
    sourceUrl: 'https://example.com/tab1',
    provider: 'ultimate-guitar'
  }

  const mockTabDetail = {
    ...mockTab,
    content: 'Em7 G D C\nToday is gonna be the day...',
    notation: 'Capo on 2nd fret',
    tuning: 'Standard',
    capo: 2
  }

  let authToken: string

  beforeEach(async () => {
    vi.clearAllMocks()
    
    // Mock authentication
    authToken = 'valid-jwt-token'
    
    // Mock paid user middleware
    vi.doMock('../middleware/paidUser', () => ({
      requirePaidUser: (req: any, res: any, next: any) => next()
    }))

    // Mock auth middleware
    vi.doMock('../middleware/auth', () => ({
      requireAuth: (req: any, res: any, next: any) => {
        req.user = mockUser
        next()
      }
    }))

    // Mock Redis cache misses by default
    mockRedisService.get.mockResolvedValue(null)
    mockRedisService.setex.mockResolvedValue('OK')
  })

  describe('POST /tabs/search', () => {
    it('should search tabs with caching', async () => {
      const mockSearchResponse = {
        tabs: [mockTab],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          hasMore: false
        }
      }

      mockExternalTabService.searchTabs.mockResolvedValue(mockSearchResponse)

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'wonderwall',
          tabType: 'chords',
          page: 1,
          limit: 20
        })
        .expect(200)

      expect(response.body).toEqual({
        data: mockSearchResponse.tabs,
        pagination: mockSearchResponse.pagination,
        cached: false
      })

      expect(mockExternalTabService.searchTabs).toHaveBeenCalledWith({
        query: 'wonderwall',
        tabType: 'chords',
        page: 1,
        limit: 20
      })

      // Should attempt to cache the results
      expect(mockRedisService.setex).toHaveBeenCalled()
    })

    it('should return cached search results', async () => {
      const cachedResponse = {
        tabs: [mockTab],
        pagination: { page: 1, limit: 20, total: 1, hasMore: false }
      }

      // Mock cache hit
      mockRedisService.get.mockResolvedValue(JSON.stringify(cachedResponse))

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'wonderwall',
          page: 1
        })
        .expect(200)

      expect(response.body).toEqual({
        data: cachedResponse.tabs,
        pagination: cachedResponse.pagination,
        cached: true
      })

      // Should not call external service when cache hit
      expect(mockExternalTabService.searchTabs).not.toHaveBeenCalled()
    })

    it('should handle search errors', async () => {
      mockExternalTabService.searchTabs.mockRejectedValue(new Error('API_ERROR: Service unavailable'))

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'test',
          page: 1
        })
        .expect(502)

      expect(response.body).toEqual({
        error: 'External service temporarily unavailable',
        code: 'EXTERNAL_API_ERROR'
      })
    })

    it('should handle rate limit errors', async () => {
      mockExternalTabService.searchTabs.mockRejectedValue(new Error('RATE_LIMIT: API rate limit exceeded'))

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'test',
          page: 1
        })
        .expect(429)

      expect(response.body).toEqual({
        error: 'Rate limit exceeded on external service',
        code: 'EXTERNAL_RATE_LIMIT'
      })
    })

    it('should validate search parameters', async () => {
      // Missing required query parameter
      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          page: 1
        })
        .expect(400)

      expect(response.body.error).toContain('validation')
    })

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/tabs/search')
        .send({
          query: 'test'
        })
        .expect(401)

      expect(response.body).toEqual({
        error: 'Authentication required'
      })
    })
  })

  describe('POST /tabs/:id/detail', () => {
    it('should get tab detail with caching', async () => {
      mockExternalTabService.getTabDetail.mockResolvedValue(mockTabDetail)

      const response = await request(app)
        .post('/tabs/1/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          provider: 'ultimate-guitar'
        })
        .expect(200)

      expect(response.body).toEqual({
        data: mockTabDetail,
        cached: false
      })

      expect(mockExternalTabService.getTabDetail).toHaveBeenCalledWith('1', 'ultimate-guitar')
      expect(mockRedisService.setex).toHaveBeenCalled()
    })

    it('should return cached tab detail', async () => {
      // Mock cache hit
      mockRedisService.get.mockResolvedValue(JSON.stringify(mockTabDetail))

      const response = await request(app)
        .post('/tabs/1/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          provider: 'ultimate-guitar'
        })
        .expect(200)

      expect(response.body).toEqual({
        data: mockTabDetail,
        cached: true
      })

      expect(mockExternalTabService.getTabDetail).not.toHaveBeenCalled()
    })

    it('should handle tab not found', async () => {
      mockExternalTabService.getTabDetail.mockResolvedValue(null)

      const response = await request(app)
        .post('/tabs/999/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          provider: 'ultimate-guitar'
        })
        .expect(404)

      expect(response.body).toEqual({
        error: 'Tab not found',
        code: 'TAB_NOT_FOUND'
      })
    })

    it('should validate provider parameter', async () => {
      const response = await request(app)
        .post('/tabs/1/detail')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          provider: 'invalid-provider'
        })
        .expect(400)

      expect(response.body.error).toContain('validation')
    })
  })

  describe('GET /tabs/favorites', () => {
    it('should get user favorites', async () => {
      const mockFavorites = [
        {
          id: 'fav-1',
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Wonderwall',
          artist: 'Oasis',
          difficulty: 2,
          tabType: 'chords',
          previewUrl: 'https://example.com/preview1',
          sourceUrl: 'https://example.com/tab1',
          createdAt: new Date()
        }
      ]

      mockPrisma.favoriteTab.findMany.mockResolvedValue(mockFavorites)

      const response = await request(app)
        .get('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body).toEqual({
        data: mockFavorites
      })

      expect(mockPrisma.favoriteTab.findMany).toHaveBeenCalledWith({
        where: { userId: mockUser.userId },
        orderBy: { createdAt: 'desc' },
        select: expect.any(Object)
      })
    })

    it('should return empty array when no favorites', async () => {
      mockPrisma.favoriteTab.findMany.mockResolvedValue([])

      const response = await request(app)
        .get('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body).toEqual({
        data: []
      })
    })
  })

  describe('POST /tabs/favorites', () => {
    const favoriteData = {
      externalId: '1',
      provider: 'ultimate-guitar',
      title: 'Wonderwall',
      artist: 'Oasis',
      difficulty: 2,
      tabType: 'chords',
      previewUrl: 'https://example.com/preview1',
      sourceUrl: 'https://example.com/tab1'
    }

    it('should add tab to favorites', async () => {
      const mockCreatedFavorite = {
        id: 'fav-1',
        ...favoriteData,
        createdAt: new Date()
      }

      mockPrisma.favoriteTab.create.mockResolvedValue(mockCreatedFavorite)

      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send(favoriteData)
        .expect(201)

      expect(response.body).toEqual({
        message: 'Tab added to favorites',
        data: mockCreatedFavorite
      })

      expect(mockPrisma.favoriteTab.create).toHaveBeenCalledWith({
        data: {
          userId: mockUser.userId,
          ...favoriteData
        },
        select: expect.any(Object)
      })
    })

    it('should handle duplicate favorite', async () => {
      const duplicateError = new Error('Unique constraint violation')
      duplicateError.message = 'Unique constraint failed'
      
      mockPrisma.favoriteTab.create.mockRejectedValue(duplicateError)

      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send(favoriteData)
        .expect(409)

      expect(response.body).toEqual({
        error: 'Tab already in favorites',
        code: 'ALREADY_FAVORITED'
      })
    })

    it('should validate favorite data', async () => {
      const response = await request(app)
        .post('/tabs/favorites')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          // Missing required fields
          externalId: '1'
        })
        .expect(400)

      expect(response.body.error).toContain('validation')
    })
  })

  describe('DELETE /tabs/favorites/:id', () => {
    it('should remove favorite', async () => {
      mockPrisma.favoriteTab.deleteMany.mockResolvedValue({ count: 1 })

      const response = await request(app)
        .delete('/tabs/favorites/fav-1')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200)

      expect(response.body).toEqual({
        message: 'Tab removed from favorites'
      })

      expect(mockPrisma.favoriteTab.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 'fav-1',
          userId: mockUser.userId
        }
      })
    })

    it('should handle favorite not found', async () => {
      mockPrisma.favoriteTab.deleteMany.mockResolvedValue({ count: 0 })

      const response = await request(app)
        .delete('/tabs/favorites/nonexistent')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(404)

      expect(response.body).toEqual({
        error: 'Favorite not found',
        code: 'FAVORITE_NOT_FOUND'
      })
    })
  })

  describe('Rate Limiting', () => {
    it('should enforce rate limits on tab endpoints', async () => {
      // Mock rate limit exceeded
      vi.doMock('../middleware/rateLimit', () => ({
        rateLimit: () => (req: any, res: any, next: any) => {
          res.status(429).json({
            error: 'Too many tab requests. Please slow down.'
          })
        }
      }))

      const response = await request(app)
        .post('/tabs/search')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          query: 'test'
        })
        .expect(429)

      expect(response.body.error).toContain('Too many tab requests')
    })
  })
})