import { describe, it, expect, beforeEach, vi, MockedFunction } from 'vitest'
import { TabService } from '../services/tabService.js'
import { ExternalTabService } from '../services/externalTabService.js'
import { prisma } from '../lib/db.js'
import { withCacheAside } from '../../../../packages/redis/dist/index.js'

// Mock external dependencies
vi.mock('../services/externalTabService.js')
vi.mock('../../../../packages/redis/dist/index.js')

const mockExternalTabService = ExternalTabService as any
const mockWithCacheAside = withCacheAside as MockedFunction<typeof withCacheAside>

describe('TabService', () => {
  let testUser: any

  beforeEach(async () => {
    // Create test user
    testUser = await prisma.user.create({
      data: {
        email: 'test@example.com',
        passwordHash: 'hashedpassword',
        plan: 'premium',
        subscriptionStatus: 'active'
      }
    })

    // Clear mocks
    vi.clearAllMocks()
  })

  describe('searchTabs', () => {
    it('should search tabs and cache results', async () => {
      const mockSearchResponse = {
        tabs: [
          {
            id: '1',
            title: 'Test Song',
            artist: 'Test Artist',
            difficulty: 2,
            tabType: 'tab',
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
      mockWithCacheAside.mockImplementation(async (key, ttl, loader) => {
        return await loader()
      })

      const result = await TabService.searchTabs({
        query: 'test',
        page: 1,
        limit: 20
      }, testUser.id)

      expect(result.tabs).toEqual(mockSearchResponse.tabs)
      expect(result.pagination).toEqual(mockSearchResponse.pagination)
      expect(mockWithCacheAside).toHaveBeenCalled()
      expect(mockExternalTabService.searchTabs).toHaveBeenCalledWith({
        query: 'test',
        page: 1,
        limit: 20
      })
    })

    it('should pass search filters to external service', async () => {
      const searchParams = {
        query: 'wonderwall',
        artist: 'oasis',
        tabType: 'chords' as const,
        difficulty: 2,
        provider: 'ultimate-guitar' as const,
        page: 1,
        limit: 10
      }

      mockExternalTabService.searchTabs = vi.fn().mockResolvedValue({
        tabs: [],
        pagination: { page: 1, limit: 10, total: 0, hasMore: false }
      })
      mockWithCacheAside.mockImplementation(async (key, ttl, loader) => {
        return await loader()
      })

      await TabService.searchTabs(searchParams, testUser.id)

      expect(mockExternalTabService.searchTabs).toHaveBeenCalledWith(searchParams)
    })
  })

  describe('getTabDetail', () => {
    it('should get tab detail and cache result', async () => {
      const mockTabDetail = {
        id: '1',
        title: 'Test Song',
        artist: 'Test Artist',
        difficulty: 2,
        tabType: 'tab',
        sourceUrl: 'https://example.com/tab1',
        provider: 'ultimate-guitar',
        content: 'E|---0---2---\nB|---1---3---',
        tuning: 'Standard',
        capo: 0
      }

      mockExternalTabService.getTabDetail = vi.fn().mockResolvedValue(mockTabDetail)
      mockWithCacheAside.mockImplementation(async (key, ttl, loader) => {
        return await loader()
      })

      const result = await TabService.getTabDetail('1', 'ultimate-guitar', testUser.id)

      expect(result).toEqual(mockTabDetail)
      expect(mockWithCacheAside).toHaveBeenCalled()
      expect(mockExternalTabService.getTabDetail).toHaveBeenCalledWith('1', 'ultimate-guitar')
    })
  })

  describe('addFavorite', () => {
    it('should add tab to favorites', async () => {
      const favoriteData = {
        externalId: '1',
        provider: 'ultimate-guitar',
        title: 'Test Song',
        artist: 'Test Artist',
        difficulty: 2,
        tabType: 'tab',
        sourceUrl: 'https://example.com/tab1'
      }

      const result = await TabService.addFavorite(testUser.id, favoriteData)

      expect(result).toBeDefined()
      expect(result.title).toBe(favoriteData.title)
      expect(result.artist).toBe(favoriteData.artist)
      expect(result.externalId).toBe(favoriteData.externalId)
      expect(result.provider).toBe(favoriteData.provider)

      // Verify it was saved to database
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: result.id }
      })
      expect(dbFavorite).toBeDefined()
      expect(dbFavorite!.title).toBe(favoriteData.title)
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
      await TabService.addFavorite(testUser.id, favoriteData)

      // Try to add duplicate
      await expect(
        TabService.addFavorite(testUser.id, favoriteData)
      ).rejects.toThrow('Tab already exists in favorites')
    })
  })

  describe('getFavorites', () => {
    it('should get user favorites ordered by creation date', async () => {
      // Create test favorites
      const favorite1 = await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Song 1',
          artist: 'Artist 1',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      const favorite2 = await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '2',
          provider: 'songsterr',
          title: 'Song 2',
          artist: 'Artist 2',
          tabType: 'chords',
          sourceUrl: 'https://example.com/2'
        }
      })

      const result = await TabService.getFavorites(testUser.id)

      expect(result).toHaveLength(2)
      // Should be ordered by creation date desc (newest first)
      expect(result[0].id).toBe(favorite2.id)
      expect(result[1].id).toBe(favorite1.id)
    })

    it('should return empty array for user with no favorites', async () => {
      const result = await TabService.getFavorites(testUser.id)
      expect(result).toEqual([])
    })

    it('should only return favorites for the specific user', async () => {
      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@example.com',
          passwordHash: 'hashedpassword'
        }
      })

      // Create favorites for both users
      await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'User 1 Song',
          artist: 'Artist 1',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      await prisma.favoriteTab.create({
        data: {
          userId: otherUser.id,
          externalId: '2',
          provider: 'ultimate-guitar',
          title: 'User 2 Song',
          artist: 'Artist 2',
          tabType: 'tab',
          sourceUrl: 'https://example.com/2'
        }
      })

      const result = await TabService.getFavorites(testUser.id)
      expect(result).toHaveLength(1)
      expect(result[0].title).toBe('User 1 Song')
    })
  })

  describe('removeFavorite', () => {
    it('should remove user favorite', async () => {
      // Create test favorite
      const favorite = await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Test Song',
          artist: 'Test Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      const result = await TabService.removeFavorite(testUser.id, favorite.id)

      expect(result).toBe(true)

      // Verify it was deleted
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: favorite.id }
      })
      expect(dbFavorite).toBeNull()
    })

    it('should return false for non-existent favorite', async () => {
      const result = await TabService.removeFavorite(testUser.id, 'non-existent-id')
      expect(result).toBe(false)
    })

    it('should not remove other user\'s favorites', async () => {
      // Create another user
      const otherUser = await prisma.user.create({
        data: {
          email: 'other@example.com',
          passwordHash: 'hashedpassword'
        }
      })

      // Create favorite for other user
      const otherFavorite = await prisma.favoriteTab.create({
        data: {
          userId: otherUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Other User Song',
          artist: 'Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      const result = await TabService.removeFavorite(testUser.id, otherFavorite.id)

      expect(result).toBe(false)

      // Verify other user's favorite still exists
      const dbFavorite = await prisma.favoriteTab.findUnique({
        where: { id: otherFavorite.id }
      })
      expect(dbFavorite).toBeDefined()
    })
  })

  describe('isFavorite', () => {
    it('should return true for existing favorite', async () => {
      await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Test Song',
          artist: 'Test Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      const result = await TabService.isFavorite(testUser.id, '1', 'ultimate-guitar')
      expect(result).toBe(true)
    })

    it('should return false for non-existent favorite', async () => {
      const result = await TabService.isFavorite(testUser.id, '1', 'ultimate-guitar')
      expect(result).toBe(false)
    })

    it('should return false for different provider', async () => {
      await prisma.favoriteTab.create({
        data: {
          userId: testUser.id,
          externalId: '1',
          provider: 'ultimate-guitar',
          title: 'Test Song',
          artist: 'Test Artist',
          tabType: 'tab',
          sourceUrl: 'https://example.com/1'
        }
      })

      const result = await TabService.isFavorite(testUser.id, '1', 'songsterr')
      expect(result).toBe(false)
    })
  })
})