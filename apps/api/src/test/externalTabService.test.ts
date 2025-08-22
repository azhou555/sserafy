import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fetch, { Response } from 'node-fetch'
import { ExternalTabService } from '../services/externalTabService'

// Mock node-fetch
vi.mock('node-fetch')
const mockFetch = vi.mocked(fetch)

// Mock environment variables
const originalEnv = process.env

describe('ExternalTabService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    // Reset environment variables for each test
    process.env = {
      ...originalEnv,
      ULTIMATE_GUITAR_API_URL: 'https://api.ultimate-guitar.com/v1',
      ULTIMATE_GUITAR_API_KEY: 'test-api-key',
      SONGSTERR_API_URL: 'https://api.songsterr.com/v1',
      SONGSTERR_API_KEY: 'test-songsterr-key'
    }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  describe('Ultimate Guitar API', () => {
    const mockUGResponse = {
      results: [
        {
          id: 123,
          title: 'Wonderwall',
          artist: 'Oasis',
          difficulty: 2,
          type: 'chords',
          preview_url: 'https://ug.com/preview/123',
          url: 'https://ug.com/tab/123'
        }
      ],
      total: 1
    }

    it('should search Ultimate Guitar tabs successfully', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue(mockUGResponse)
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.searchTabs({
        query: 'wonderwall',
        provider: 'ultimate-guitar',
        page: 1,
        limit: 20
      })

      expect(result).toEqual({
        tabs: [
          {
            id: '123',
            title: 'Wonderwall',
            artist: 'Oasis',
            difficulty: 2,
            tabType: 'chords',
            previewUrl: 'https://ug.com/preview/123',
            sourceUrl: 'https://ug.com/tab/123',
            provider: 'ultimate-guitar'
          }
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          hasMore: false
        }
      })

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('https://api.ultimate-guitar.com/v1/tabs/search'),
        expect.objectContaining({
          headers: {
            'Authorization': 'Bearer test-api-key',
            'Content-Type': 'application/json'
          }
        })
      )
    })

    it('should get Ultimate Guitar tab detail', async () => {
      const mockDetailResponse = {
        id: 123,
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        type: 'chords',
        preview_url: 'https://ug.com/preview/123',
        url: 'https://ug.com/tab/123',
        content: 'Em7 G D C\nToday is gonna be the day...',
        notation: 'Standard tuning, capo 2',
        tuning: 'Standard',
        capo: 2
      }

      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue(mockDetailResponse)
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.getTabDetail('123', 'ultimate-guitar')

      expect(result).toEqual({
        id: '123',
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        tabType: 'chords',
        previewUrl: 'https://ug.com/preview/123',
        sourceUrl: 'https://ug.com/tab/123',
        provider: 'ultimate-guitar',
        content: 'Em7 G D C\nToday is gonna be the day...',
        notation: 'Standard tuning, capo 2',
        tuning: 'Standard',
        capo: 2
      })
    })

    it('should handle Ultimate Guitar API rate limit', async () => {
      const mockResponse = {
        ok: false,
        status: 429
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      await expect(
        ExternalTabService.searchTabs({
          query: 'test',
          provider: 'ultimate-guitar'
        })
      ).rejects.toThrow('RATE_LIMIT: Ultimate Guitar API rate limit exceeded')
    })

    it('should handle Ultimate Guitar API error', async () => {
      const mockResponse = {
        ok: false,
        status: 500
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      await expect(
        ExternalTabService.searchTabs({
          query: 'test',
          provider: 'ultimate-guitar'
        })
      ).rejects.toThrow('API_ERROR: Ultimate Guitar API error: 500')
    })

    it('should handle tab not found', async () => {
      const mockResponse = {
        ok: false,
        status: 404
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.getTabDetail('nonexistent', 'ultimate-guitar')
      expect(result).toBeNull()
    })
  })

  describe('Songsterr API', () => {
    const mockSongsterrResponse = [
      {
        id: 456,
        title: 'Hotel California',
        artist: { name: 'Eagles' },
        chordsPresent: true
      }
    ]

    it('should search Songsterr tabs successfully', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue(mockSongsterrResponse)
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.searchTabs({
        query: 'hotel california',
        provider: 'songsterr',
        page: 1,
        limit: 20
      })

      expect(result).toEqual({
        tabs: [
          {
            id: '456',
            title: 'Hotel California',
            artist: 'Eagles',
            difficulty: undefined,
            tabType: 'tab',
            previewUrl: 'https://songsterr.com/a/wa/song?id=456',
            sourceUrl: 'https://songsterr.com/a/wsa/song?id=456',
            provider: 'songsterr'
          }
        ],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          hasMore: false
        }
      })

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining('https://api.songsterr.com/v1/songs'),
        expect.objectContaining({
          headers: {
            'Authorization': 'Bearer test-songsterr-key',
            'Content-Type': 'application/json'
          }
        })
      )
    })

    it('should get Songsterr tab detail', async () => {
      const mockDetailResponse = {
        id: 456,
        title: 'Hotel California',
        artist: { name: 'Eagles' },
        chordsPresent: true
      }

      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue(mockDetailResponse)
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.getTabDetail('456', 'songsterr')

      expect(result).toEqual({
        id: '456',
        title: 'Hotel California',
        artist: 'Eagles',
        difficulty: undefined,
        tabType: 'tab',
        previewUrl: 'https://songsterr.com/a/wa/song?id=456',
        sourceUrl: 'https://songsterr.com/a/wsa/song?id=456',
        provider: 'songsterr',
        content: undefined,
        notation: undefined,
        tuning: undefined,
        capo: undefined
      })
    })

    it('should handle Songsterr API rate limit', async () => {
      const mockResponse = {
        ok: false,
        status: 429
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      await expect(
        ExternalTabService.searchTabs({
          query: 'test',
          provider: 'songsterr'
        })
      ).rejects.toThrow('RATE_LIMIT: Songsterr API rate limit exceeded')
    })
  })

  describe('Multiple Provider Search', () => {
    it('should search multiple providers when no provider specified', async () => {
      const mockUGResponse = {
        results: [
          {
            id: 123,
            title: 'Test Song',
            artist: 'Test Artist',
            difficulty: 2,
            type: 'tab'
          }
        ],
        total: 1
      }

      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue(mockUGResponse)
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      const result = await ExternalTabService.searchTabs({
        query: 'test',
        // No provider specified - should default to Ultimate Guitar
      })

      expect(result.tabs).toHaveLength(1)
      expect(result.tabs[0].provider).toBe('ultimate-guitar')
    })
  })

  describe('Mock Data Fallback', () => {
    beforeEach(() => {
      // Remove API keys to trigger fallback
      delete process.env.ULTIMATE_GUITAR_API_KEY
      delete process.env.SONGSTERR_API_KEY
    })

    it('should return mock data when API key not configured', async () => {
      const result = await ExternalTabService.searchTabs({
        query: 'wonderwall',
        provider: 'ultimate-guitar'
      })

      expect(result.tabs).toHaveLength(1)
      expect(result.tabs[0].title).toBe('Wonderwall')
      expect(result.tabs[0].provider).toBe('ultimate-guitar')
    })

    it('should return mock detail when API key not configured', async () => {
      const result = await ExternalTabService.getTabDetail('1', 'ultimate-guitar')

      expect(result).not.toBeNull()
      expect(result?.title).toBe('Wonderwall')
      expect(result?.content).toContain('Em7 G D C')
    })

    it('should filter mock results by query', async () => {
      const result = await ExternalTabService.searchTabs({
        query: 'stairway',
        provider: 'ultimate-guitar'
      })

      expect(result.tabs).toHaveLength(1)
      expect(result.tabs[0].title).toBe('Stairway to Heaven')
    })

    it('should return empty results when query doesn\'t match', async () => {
      const result = await ExternalTabService.searchTabs({
        query: 'nonexistentsong',
        provider: 'ultimate-guitar'
      })

      expect(result.tabs).toHaveLength(0)
    })
  })

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      mockFetch.mockRejectedValue(new Error('Network error'))

      // Should fallback to mock data on network error
      const result = await ExternalTabService.searchTabs({
        query: 'wonderwall',
        provider: 'ultimate-guitar'
      })

      expect(result.tabs).toHaveLength(1)
      expect(result.tabs[0].title).toBe('Wonderwall')
    })

    it('should handle fetch timeout gracefully', async () => {
      const mockResponse = new Promise((resolve) => {
        // Never resolve to simulate timeout
        setTimeout(resolve, 15000)
      })

      mockFetch.mockReturnValue(mockResponse as any)

      // Should timeout and fallback to mock data
      const result = await ExternalTabService.searchTabs({
        query: 'test',
        provider: 'ultimate-guitar'
      })

      expect(result).toBeDefined()
    })

    it('should throw error for unsupported provider', async () => {
      await expect(
        ExternalTabService.searchTabs({
          query: 'test',
          provider: 'unsupported' as any
        })
      ).rejects.toThrow('Unsupported provider: unsupported')
    })

    it('should handle malformed JSON response', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockRejectedValue(new Error('Invalid JSON'))
      } as unknown as Response

      mockFetch.mockResolvedValue(mockResponse)

      // Should fallback to mock data on JSON parse error
      const result = await ExternalTabService.searchTabs({
        query: 'test',
        provider: 'ultimate-guitar'
      })

      expect(result).toBeDefined()
      expect(result.tabs).toHaveLength(0) // No matching mock data
    })
  })
})