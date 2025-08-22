import { prisma } from '../lib/db.js'
import { TabSearchRequest, TabFavoriteRequest } from '../schemas/tabSchemas.js'
import { withCacheAside, keyTabDetail, keyTabSearch, TTL } from '../../../../packages/redis/dist/index.js'
import { ExternalTabService } from './externalTabService.js'
import { LocalTabProvider } from './localTabProvider.js'

export interface TabResult {
  id: string
  title: string
  artist: string
  difficulty?: number
  tabType: string
  previewUrl?: string
  sourceUrl: string
  provider: string
}

export interface TabDetail extends TabResult {
  content?: string
  notation?: string
  tuning?: string
  capo?: number
}

export interface TabSearchResponse {
  tabs: TabResult[]
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
  cached?: boolean
}

export interface TabDetailResponse extends TabDetail {
  cached?: boolean
}

export class TabService {
  static async searchTabs(params: TabSearchRequest, userId: string): Promise<TabSearchResponse> {
    const { query, artist, tabType, difficulty, page = 1, limit = 20, provider } = params
    
    // Create cache key
    const searchKey = keyTabSearch(
      provider || 'all',
      `${query}:${artist || ''}:${tabType || ''}:${difficulty || ''}`,
      page
    )
    
    return withCacheAside(
      searchKey,
      TTL.SEARCH,
      async () => {
        // Route to appropriate provider
        if (provider === 'local') {
          const results = await LocalTabProvider.searchTabs({
            query,
            artist,
            tabType,
            difficulty,
            page,
            limit,
            provider
          })
          return {
            tabs: results.tabs,
            pagination: results.pagination
          }
        } else if (provider && provider !== 'local') {
          // External provider (ultimate-guitar, songsterr, etc.)
          const results = await ExternalTabService.searchTabs({
            query,
            artist,
            tabType,
            difficulty,
            page,
            limit,
            provider
          })
          return {
            tabs: results.tabs,
            pagination: results.pagination
          }
        } else {
          // Search all providers (default behavior)
          // For now, prioritize local tabs
          const localResults = await LocalTabProvider.searchTabs({
            query,
            artist,
            tabType,
            difficulty,
            page,
            limit: Math.floor(limit * 0.7) // 70% local results
          })
          
          // Could also fetch external results and merge
          // For now, just return local results
          return {
            tabs: localResults.tabs,
            pagination: localResults.pagination
          }
        }
      }
    )
  }

  static async getTabDetail(externalId: string, provider: string, userId: string): Promise<TabDetailResponse | null> {
    const detailKey = keyTabDetail(provider, externalId)
    
    return withCacheAside(
      detailKey,
      TTL.DETAIL,
      async () => {
        if (provider === 'local') {
          const detail = await LocalTabProvider.getTabDetail(externalId)
          return detail
        } else {
          const detail = await ExternalTabService.getTabDetail(externalId, provider)
          return detail
        }
      }
    )
  }

  static async getFavorites(userId: string) {
    const favorites = await prisma.favoriteTab.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        externalId: true,
        provider: true,
        title: true,
        artist: true,
        difficulty: true,
        tabType: true,
        previewUrl: true,
        sourceUrl: true,
        createdAt: true
      }
    })

    return favorites
  }

  static async addFavorite(userId: string, favoriteData: TabFavoriteRequest) {
    try {
      const favorite = await prisma.favoriteTab.create({
        data: {
          userId,
          externalId: favoriteData.externalId,
          provider: favoriteData.provider,
          title: favoriteData.title,
          artist: favoriteData.artist,
          difficulty: favoriteData.difficulty,
          tabType: favoriteData.tabType,
          previewUrl: favoriteData.previewUrl,
          sourceUrl: favoriteData.sourceUrl
        },
        select: {
          id: true,
          externalId: true,
          provider: true,
          title: true,
          artist: true,
          difficulty: true,
          tabType: true,
          previewUrl: true,
          sourceUrl: true,
          createdAt: true
        }
      })

      return favorite
    } catch (error) {
      if (error instanceof Error && error.message.includes('Unique constraint')) {
        throw new Error('Tab already exists in favorites')
      }
      throw error
    }
  }

  static async removeFavorite(userId: string, favoriteId: string): Promise<boolean> {
    const result = await prisma.favoriteTab.deleteMany({
      where: {
        id: favoriteId,
        userId
      }
    })

    return result.count > 0
  }

  static async isFavorite(userId: string, externalId: string, provider: string): Promise<boolean> {
    const favorite = await prisma.favoriteTab.findUnique({
      where: {
        userId_externalId_provider: {
          userId,
          externalId,
          provider
        }
      }
    })

    return !!favorite
  }
}