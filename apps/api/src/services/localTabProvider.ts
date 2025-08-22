import { prisma } from '../lib/db.js'
import { TabSearchRequest, TabSearchResponse, TabResult, TabDetail, TabDetailResponse } from './tabService.js'
import { generateDownloadUrl } from '../utils/s3.js'
import logger from '../utils/logger.js'

export class LocalTabProvider {
  /**
   * Search local tabs with full-text search and filters
   */
  static async searchTabs(params: TabSearchRequest): Promise<Omit<TabSearchResponse, 'cached'>> {
    const { query, artist, difficulty, page = 1, limit = 20, tabType } = params
    
    logger.debug('Searching local tabs', { query, artist, difficulty, page, limit })

    const skip = (page - 1) * limit
    
    // Build search conditions
    const where: any = {}
    const orderBy: any[] = []

    // Full-text search on title and artist
    if (query) {
      where.OR = [
        { title: { contains: query, mode: 'insensitive' } },
        { artist: { contains: query, mode: 'insensitive' } },
        { searchVector: { contains: query.toLowerCase() } }
      ]
    }

    // Filter by artist if specified
    if (artist) {
      where.artist = { contains: artist, mode: 'insensitive' }
    }

    // Filter by difficulty
    if (difficulty) {
      where.difficulty = difficulty
    }

    // Note: tabType filtering not implemented as alphatab files are primarily guitar tabs
    // Could be extended if tab metadata includes instrument type

    // Ordering: relevance for search queries, otherwise by title
    if (query) {
      // For search queries, prioritize exact matches and shorter titles
      orderBy.push(
        { title: 'asc' },
        { artist: 'asc' }
      )
    } else {
      orderBy.push(
        { title: 'asc' },
        { artist: 'asc' }
      )
    }

    // Execute query with count
    const [tabs, total] = await Promise.all([
      prisma.localTab.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          artist: true,
          genre: true,
          difficulty: true,
          s3Key: true,
          s3Url: true,
          tempo: true,
          duration: true,
          tracks: true
        }
      }),
      prisma.localTab.count({ where })
    ])

    // Transform to TabResult format
    const tabResults: TabResult[] = tabs.map(tab => ({
      id: tab.id,
      title: tab.title,
      artist: tab.artist,
      difficulty: tab.difficulty || undefined,
      tabType: 'tab', // Alphatab files are guitar tabs
      previewUrl: undefined, // Could generate preview images in future
      sourceUrl: tab.s3Url,
      provider: 'local'
    }))

    const hasMore = skip + limit < total

    return {
      tabs: tabResults,
      pagination: {
        page,
        limit,
        total,
        hasMore
      }
    }
  }

  /**
   * Get detailed information for a local tab
   */
  static async getTabDetail(id: string): Promise<Omit<TabDetailResponse, 'cached'> | null> {
    logger.debug('Getting local tab detail', { id })

    const tab = await prisma.localTab.findUnique({
      where: { id }
    })

    if (!tab) {
      logger.warn('Local tab not found', { id })
      return null
    }

    try {
      // Generate signed URL for downloading the alphatab content
      const signedUrl = await generateDownloadUrl(tab.s3Key)
      
      // For now, we return the signed URL as the content
      // In production, you might want to fetch and return the actual alphatab content
      const tabDetail: Omit<TabDetailResponse, 'cached'> = {
        id: tab.id,
        title: tab.title,
        artist: tab.artist,
        difficulty: tab.difficulty || undefined,
        tabType: 'tab',
        previewUrl: undefined,
        sourceUrl: signedUrl, // Use signed URL for secure access
        provider: 'local',
        content: undefined, // Could fetch actual alphatab content here
        notation: 'alphatab', // Indicate this is alphatab format
        tuning: tab.tuning || undefined,
        capo: undefined // Not typically stored in alphatab metadata
      }

      return tabDetail

    } catch (error) {
      logger.error('Error generating signed URL for local tab', { id, s3Key: tab.s3Key, error })
      throw new Error('Unable to access tab content')
    }
  }

  /**
   * Get tab content as alphatab string
   */
  static async getTabContent(id: string): Promise<string | null> {
    const tab = await prisma.localTab.findUnique({
      where: { id },
      select: { s3Key: true }
    })

    if (!tab) {
      return null
    }

    try {
      // This would require implementing S3 content fetching
      // For now, return the S3 key - frontend can fetch using signed URL
      logger.debug('Tab content requested', { id, s3Key: tab.s3Key })
      return tab.s3Key // Return S3 key for now
    } catch (error) {
      logger.error('Error fetching tab content', { id, error })
      return null
    }
  }

  /**
   * Get random tabs for discovery
   */
  static async getRandomTabs(limit: number = 12): Promise<TabResult[]> {
    // PostgreSQL random sampling
    const tabs = await prisma.$queryRaw<Array<{
      id: string
      title: string
      artist: string
      difficulty: number | null
      s3Url: string
    }>>`
      SELECT id, title, artist, difficulty, s3_url as "s3Url"
      FROM local_tabs 
      ORDER BY RANDOM() 
      LIMIT ${limit}
    `

    return tabs.map(tab => ({
      id: tab.id,
      title: tab.title,
      artist: tab.artist,
      difficulty: tab.difficulty || undefined,
      tabType: 'tab',
      previewUrl: undefined,
      sourceUrl: tab.s3Url,
      provider: 'local'
    }))
  }

  /**
   * Get tabs by genre
   */
  static async getTabsByGenre(genre: string, page: number = 1, limit: number = 20): Promise<{
    tabs: TabResult[]
    pagination: { page: number, limit: number, total: number, hasMore: boolean }
  }> {
    const skip = (page - 1) * limit

    const [tabs, total] = await Promise.all([
      prisma.localTab.findMany({
        where: {
          genre: {
            equals: genre,
            mode: 'insensitive'
          }
        },
        orderBy: [
          { title: 'asc' },
          { artist: 'asc' }
        ],
        skip,
        take: limit,
        select: {
          id: true,
          title: true,
          artist: true,
          difficulty: true,
          s3Url: true
        }
      }),
      prisma.localTab.count({
        where: {
          genre: {
            equals: genre,
            mode: 'insensitive'
          }
        }
      })
    ])

    const tabResults: TabResult[] = tabs.map(tab => ({
      id: tab.id,
      title: tab.title,
      artist: tab.artist,
      difficulty: tab.difficulty || undefined,
      tabType: 'tab',
      previewUrl: undefined,
      sourceUrl: tab.s3Url,
      provider: 'local'
    }))

    const hasMore = skip + limit < total

    return {
      tabs: tabResults,
      pagination: {
        page,
        limit,
        total,
        hasMore
      }
    }
  }

  /**
   * Get available genres with counts
   */
  static async getGenres(): Promise<Array<{ genre: string, count: number }>> {
    const genres = await prisma.localTab.groupBy({
      by: ['genre'],
      _count: true,
      where: {
        genre: {
          not: null
        }
      },
      orderBy: {
        _count: {
          genre: 'desc'
        }
      }
    })

    return genres.map(g => ({
      genre: g.genre!,
      count: g._count
    }))
  }

  /**
   * Get popular/trending tabs based on recent playback sessions
   */
  static async getPopularTabs(limit: number = 20): Promise<TabResult[]> {
    // Get tabs with most recent playback sessions
    const popularTabs = await prisma.$queryRaw<Array<{
      id: string
      title: string
      artist: string
      difficulty: number | null
      s3Url: string
      sessionCount: bigint
    }>>`
      SELECT lt.id, lt.title, lt.artist, lt.difficulty, lt.s3_url as "s3Url",
             COUNT(ps.id) as "sessionCount"
      FROM local_tabs lt
      LEFT JOIN playback_sessions ps ON ps.local_tab_id = lt.id
      WHERE ps.created_at > NOW() - INTERVAL '30 days'
      GROUP BY lt.id, lt.title, lt.artist, lt.difficulty, lt.s3_url
      ORDER BY "sessionCount" DESC, lt.title ASC
      LIMIT ${limit}
    `

    return popularTabs.map(tab => ({
      id: tab.id,
      title: tab.title,
      artist: tab.artist,
      difficulty: tab.difficulty || undefined,
      tabType: 'tab',
      previewUrl: undefined,
      sourceUrl: tab.s3Url,
      provider: 'local'
    }))
  }

  /**
   * Search suggestions/autocomplete
   */
  static async getSearchSuggestions(query: string, limit: number = 10): Promise<Array<{
    type: 'title' | 'artist'
    value: string
    count: number
  }>> {
    if (!query || query.length < 2) {
      return []
    }

    const [titleSuggestions, artistSuggestions] = await Promise.all([
      // Title suggestions
      prisma.$queryRaw<Array<{ value: string, count: bigint }>>`
        SELECT title as value, COUNT(*) as count
        FROM local_tabs
        WHERE title ILIKE ${`${query}%`}
        GROUP BY title
        ORDER BY count DESC, title ASC
        LIMIT ${Math.floor(limit / 2)}
      `,
      // Artist suggestions
      prisma.$queryRaw<Array<{ value: string, count: bigint }>>`
        SELECT artist as value, COUNT(*) as count
        FROM local_tabs
        WHERE artist ILIKE ${`${query}%`}
        GROUP BY artist
        ORDER BY count DESC, artist ASC
        LIMIT ${Math.floor(limit / 2)}
      `
    ])

    const suggestions = [
      ...titleSuggestions.map(s => ({ type: 'title' as const, value: s.value, count: Number(s.count) })),
      ...artistSuggestions.map(s => ({ type: 'artist' as const, value: s.value, count: Number(s.count) }))
    ]

    return suggestions
      .sort((a, b) => b.count - a.count)
      .slice(0, limit)
  }
}