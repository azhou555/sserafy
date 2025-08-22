import { PrismaClient, PlaybackSession } from '@prisma/client'
import { CreateSessionRequest, GetSessionsQuery } from '../schemas/sessionSchemas.js'
import RedisService from './redisService.js'
import logger from '../utils/logger.js'

const prisma = new PrismaClient()

export interface SessionSummary {
  totalSessions: number
  avgAccuracy: number
  totalPracticeTime: number
  improvementTrend: 'improving' | 'declining' | 'stable'
  favoriteMode: string
  recentSessions: PlaybackSession[]
}

export interface PaginatedSessions {
  sessions: PlaybackSession[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNext: boolean
    hasPrev: boolean
  }
}

export class SessionService {
  private static readonly CACHE_TTL = {
    SESSION_DETAIL: 3600, // 1 hour
    USER_SESSIONS: 600,   // 10 minutes
    SESSION_STATS: 1800   // 30 minutes
  }

  static async createSession(userId: string, sessionData: CreateSessionRequest): Promise<PlaybackSession> {
    try {
      const session = await prisma.playbackSession.create({
        data: {
          userId,
          ...sessionData,
          mistakeTimestamps: JSON.stringify(sessionData.mistakeTimestamps || [])
        }
      })

      // Cache the session
      await RedisService.cacheSessionDetail(session.id, session, this.CACHE_TTL.SESSION_DETAIL)

      // Invalidate user's session list cache
      await this.invalidateUserSessionsCache(userId)

      logger.info({ 
        sessionId: session.id, 
        userId, 
        accuracy: sessionData.accuracy,
        duration: sessionData.sessionDuration 
      }, 'Playback session created')

      return session
    } catch (error) {
      logger.error({ error, userId, sessionData }, 'Failed to create playback session')
      throw new Error('Failed to create session')
    }
  }

  static async getSessionById(sessionId: string, userId: string): Promise<PlaybackSession | null> {
    try {
      // Try cache first
      const cached = await RedisService.getCachedSessionDetail(sessionId)
      if (cached && cached.userId === userId) {
        logger.info({ sessionId, userId, cache: 'hit' }, 'Session retrieved from cache')
        return cached
      }

      // Fallback to database
      const session = await prisma.playbackSession.findFirst({
        where: {
          id: sessionId,
          userId
        }
      })

      if (session) {
        // Cache for next time
        await RedisService.cacheSessionDetail(sessionId, session, this.CACHE_TTL.SESSION_DETAIL)
        logger.info({ sessionId, userId, cache: 'miss' }, 'Session retrieved from database')
      }

      return session
    } catch (error) {
      logger.error({ error, sessionId, userId }, 'Failed to retrieve session')
      throw new Error('Failed to get session')
    }
  }

  static async getUserSessions(userId: string, query: GetSessionsQuery): Promise<PaginatedSessions> {
    const queryHash = JSON.stringify(query)
    
    try {
      // Try cache first
      const cached = await RedisService.getCachedUserSessions(userId, queryHash)
      if (cached) {
        logger.info({ userId, cache: 'hit' }, 'User sessions retrieved from cache')
        return cached
      }

      // Build where clause
      const where: any = { userId }
      
      if (query.fileId) {
        where.fileId = query.fileId
      }
      
      if (query.provider) {
        where.provider = query.provider
      }
      
      if (query.practiceMode) {
        where.practiceMode = query.practiceMode
      }
      
      if (query.minAccuracy !== undefined) {
        where.accuracy = { gte: query.minAccuracy }
      }

      // Get total count
      const total = await prisma.playbackSession.count({ where })

      // Get sessions with pagination
      const sessions = await prisma.playbackSession.findMany({
        where,
        orderBy: {
          [query.sortBy]: query.sortOrder
        },
        skip: (query.page - 1) * query.limit,
        take: query.limit
      })

      const totalPages = Math.ceil(total / query.limit)
      
      const result: PaginatedSessions = {
        sessions,
        pagination: {
          page: query.page,
          limit: query.limit,
          total,
          totalPages,
          hasNext: query.page < totalPages,
          hasPrev: query.page > 1
        }
      }

      // Cache the result
      await RedisService.cacheUserSessions(userId, queryHash, result, this.CACHE_TTL.USER_SESSIONS)
      
      logger.info({ 
        userId, 
        count: sessions.length, 
        total,
        cache: 'miss' 
      }, 'User sessions retrieved from database')

      return result
    } catch (error) {
      logger.error({ error, userId, query }, 'Failed to retrieve user sessions')
      throw new Error('Failed to get sessions')
    }
  }

  static async getUserSessionStats(userId: string): Promise<SessionSummary> {
    try {
      // Try cache first
      const cached = await RedisService.getCachedSessionStats(userId)
      if (cached) {
        logger.info({ userId, cache: 'hit' }, 'Session stats retrieved from cache')
        return cached
      }

      // Get all user sessions for stats
      const allSessions = await prisma.playbackSession.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' }
      })

      if (allSessions.length === 0) {
        const emptySummary: SessionSummary = {
          totalSessions: 0,
          avgAccuracy: 0,
          totalPracticeTime: 0,
          improvementTrend: 'stable',
          favoriteMode: 'free-play',
          recentSessions: []
        }
        return emptySummary
      }

      // Calculate stats
      const totalSessions = allSessions.length
      const avgAccuracy = allSessions.reduce((sum, s) => sum + s.accuracy, 0) / totalSessions
      const totalPracticeTime = allSessions.reduce((sum, s) => sum + s.sessionDuration, 0)
      
      // Determine improvement trend (compare first half vs second half of recent sessions)
      const improvementTrend = this.calculateImprovementTrend(allSessions)
      
      // Find most common practice mode
      const modeCount = allSessions.reduce((acc, s) => {
        acc[s.practiceMode] = (acc[s.practiceMode] || 0) + 1
        return acc
      }, {} as Record<string, number>)
      
      const favoriteMode = Object.entries(modeCount)
        .sort(([, a], [, b]) => b - a)[0]?.[0] || 'free-play'

      const summary: SessionSummary = {
        totalSessions,
        avgAccuracy,
        totalPracticeTime,
        improvementTrend,
        favoriteMode,
        recentSessions: allSessions.slice(0, 5) // Last 5 sessions
      }

      // Cache the result
      await RedisService.cacheSessionStats(userId, summary, this.CACHE_TTL.SESSION_STATS)
      
      logger.info({ 
        userId, 
        totalSessions, 
        avgAccuracy: avgAccuracy.toFixed(3),
        cache: 'miss'
      }, 'Session stats calculated')

      return summary
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get session stats')
      throw new Error('Failed to get session statistics')
    }
  }

  static async deleteSession(sessionId: string, userId: string): Promise<boolean> {
    try {
      const result = await prisma.playbackSession.deleteMany({
        where: {
          id: sessionId,
          userId
        }
      })

      if (result.count > 0) {
        // Clear caches
        await Promise.all([
          RedisService.del(`session:detail:${sessionId}`),
          RedisService.invalidateUserSessionCache(userId)
        ])

        logger.info({ sessionId, userId }, 'Session deleted')
        return true
      }

      return false
    } catch (error) {
      logger.error({ error, sessionId, userId }, 'Failed to delete session')
      throw new Error('Failed to delete session')
    }
  }

  private static calculateImprovementTrend(sessions: PlaybackSession[]): 'improving' | 'declining' | 'stable' {
    if (sessions.length < 4) return 'stable'

    // Split sessions in half and compare averages
    const midpoint = Math.floor(sessions.length / 2)
    const recentSessions = sessions.slice(0, midpoint)
    const olderSessions = sessions.slice(midpoint)

    const recentAvg = recentSessions.reduce((sum, s) => sum + s.accuracy, 0) / recentSessions.length
    const olderAvg = olderSessions.reduce((sum, s) => sum + s.accuracy, 0) / olderSessions.length

    const difference = recentAvg - olderAvg
    const threshold = 0.05 // 5% threshold

    if (difference > threshold) return 'improving'
    if (difference < -threshold) return 'declining'
    return 'stable'
  }

  private static async invalidateUserSessionsCache(userId: string): Promise<void> {
    try {
      await RedisService.invalidateUserSessionCache(userId)
    } catch (error) {
      logger.warn({ error, userId }, 'Failed to invalidate user sessions cache')
    }
  }
}

