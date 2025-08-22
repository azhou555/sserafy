import { Request, Response } from 'express'
import { AuthRequest } from '../middleware/auth.js'
import { SessionService } from '../services/sessionService.js'
import { CreateSessionRequest, GetSessionsQuery } from '../schemas/sessionSchemas.js'
import logger from '../utils/logger.js'

export class SessionController {
  static async createSession(
    req: AuthRequest & Request<Record<string, never>, Record<string, never>, CreateSessionRequest>, 
    res: Response
  ) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const sessionData = req.body
      const session = await SessionService.createSession(userId, sessionData)

      logger.info({ 
        sessionId: session.id, 
        userId,
        requestId: req.headers['x-request-id']
      }, 'Session created successfully')

      res.status(201).json({
        message: 'Session created successfully',
        data: session
      })
    } catch (error) {
      logger.error({ 
        error, 
        userId: req.user?.userId,
        requestId: req.headers['x-request-id']
      }, 'Session creation failed')

      if (error instanceof Error && error.message.includes('validation')) {
        return res.status(400).json({
          error: 'Invalid session data',
          code: 'VALIDATION_ERROR'
        })
      }

      res.status(500).json({
        error: 'Failed to create session'
      })
    }
  }

  static async getSession(
    req: AuthRequest & Request<{ id: string }>, 
    res: Response
  ) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { id } = req.params
      const session = await SessionService.getSessionById(id, userId)

      if (!session) {
        return res.status(404).json({
          error: 'Session not found',
          code: 'SESSION_NOT_FOUND'
        })
      }

      // Parse JSON fields for response
      const sessionWithParsedData = {
        ...session,
        mistakeTimestamps: JSON.parse(session.mistakeTimestamps as string)
      }

      res.json({
        data: sessionWithParsedData
      })
    } catch (error) {
      logger.error({ 
        error, 
        sessionId: req.params.id,
        userId: req.user?.userId,
        requestId: req.headers['x-request-id']
      }, 'Session retrieval failed')

      res.status(500).json({
        error: 'Failed to retrieve session'
      })
    }
  }

  static async getUserSessions(
    req: AuthRequest & Request<Record<string, never>, Record<string, never>, Record<string, never>, GetSessionsQuery>, 
    res: Response
  ) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const query = req.query
      const result = await SessionService.getUserSessions(userId, query)

      // Parse JSON fields in sessions
      const sessionsWithParsedData = result.sessions.map(session => ({
        ...session,
        mistakeTimestamps: JSON.parse(session.mistakeTimestamps as string)
      }))

      res.json({
        data: sessionsWithParsedData,
        pagination: result.pagination
      })
    } catch (error) {
      logger.error({ 
        error, 
        userId: req.user?.userId,
        query: req.query,
        requestId: req.headers['x-request-id']
      }, 'User sessions retrieval failed')

      res.status(500).json({
        error: 'Failed to retrieve sessions'
      })
    }
  }

  static async getSessionStats(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const stats = await SessionService.getUserSessionStats(userId)

      // Parse JSON fields in recent sessions
      const statsWithParsedData = {
        ...stats,
        recentSessions: stats.recentSessions.map(session => ({
          ...session,
          mistakeTimestamps: JSON.parse(session.mistakeTimestamps as string)
        }))
      }

      res.json({
        data: statsWithParsedData
      })
    } catch (error) {
      logger.error({ 
        error, 
        userId: req.user?.userId,
        requestId: req.headers['x-request-id']
      }, 'Session stats retrieval failed')

      res.status(500).json({
        error: 'Failed to retrieve session statistics'
      })
    }
  }

  static async deleteSession(
    req: AuthRequest & Request<{ id: string }>, 
    res: Response
  ) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { id } = req.params
      const deleted = await SessionService.deleteSession(id, userId)

      if (!deleted) {
        return res.status(404).json({
          error: 'Session not found',
          code: 'SESSION_NOT_FOUND'
        })
      }

      logger.info({ 
        sessionId: id, 
        userId,
        requestId: req.headers['x-request-id']
      }, 'Session deleted successfully')

      res.json({
        message: 'Session deleted successfully'
      })
    } catch (error) {
      logger.error({ 
        error, 
        sessionId: req.params.id,
        userId: req.user?.userId,
        requestId: req.headers['x-request-id']
      }, 'Session deletion failed')

      res.status(500).json({
        error: 'Failed to delete session'
      })
    }
  }

  // Get session analytics for a specific tab/song
  static async getTabAnalytics(
    req: AuthRequest & Request<Record<string, never>, Record<string, never>, Record<string, never>, { 
      fileId?: string
      externalTabId?: string 
      provider?: string 
    }>, 
    res: Response
  ) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { fileId, externalTabId, provider } = req.query

      if (!fileId && (!externalTabId || !provider)) {
        return res.status(400).json({
          error: 'Either fileId or both externalTabId and provider are required',
          code: 'MISSING_IDENTIFIERS'
        })
      }

      const query: GetSessionsQuery = {
        page: 1,
        limit: 100, // Get all sessions for this tab
        sortBy: 'createdAt',
        sortOrder: 'asc'
      }

      if (fileId) {
        query.fileId = fileId
      } else {
        // For external tabs, we'd need to modify the service to support this
        // For now, return an appropriate response
        return res.status(501).json({
          error: 'External tab analytics not yet implemented',
          code: 'FEATURE_NOT_IMPLEMENTED'
        })
      }

      const result = await SessionService.getUserSessions(userId, query)
      
      if (result.sessions.length === 0) {
        return res.json({
          data: {
            sessionCount: 0,
            avgAccuracy: 0,
            bestAccuracy: 0,
            totalPracticeTime: 0,
            improvementTrend: 'stable',
            sessions: []
          }
        })
      }

      // Calculate analytics
      const sessions = result.sessions
      const accuracies = sessions.map(s => s.accuracy)
      const avgAccuracy = accuracies.reduce((sum, acc) => sum + acc, 0) / accuracies.length
      const bestAccuracy = Math.max(...accuracies)
      const totalPracticeTime = sessions.reduce((sum, s) => sum + s.sessionDuration, 0)
      
      // Calculate improvement trend
      let improvementTrend: 'improving' | 'declining' | 'stable' = 'stable'
      if (sessions.length >= 2) {
        const firstHalf = sessions.slice(0, Math.floor(sessions.length / 2))
        const secondHalf = sessions.slice(Math.floor(sessions.length / 2))
        
        const firstHalfAvg = firstHalf.reduce((sum, s) => sum + s.accuracy, 0) / firstHalf.length
        const secondHalfAvg = secondHalf.reduce((sum, s) => sum + s.accuracy, 0) / secondHalf.length
        
        const difference = secondHalfAvg - firstHalfAvg
        if (difference > 0.05) improvementTrend = 'improving'
        else if (difference < -0.05) improvementTrend = 'declining'
      }

      const analytics = {
        sessionCount: sessions.length,
        avgAccuracy,
        bestAccuracy,
        totalPracticeTime,
        improvementTrend,
        sessions: sessions.map(session => ({
          ...session,
          mistakeTimestamps: JSON.parse(session.mistakeTimestamps as string)
        }))
      }

      res.json({
        data: analytics
      })
    } catch (error) {
      logger.error({ 
        error, 
        userId: req.user?.userId,
        query: req.query,
        requestId: req.headers['x-request-id']
      }, 'Tab analytics retrieval failed')

      res.status(500).json({
        error: 'Failed to retrieve tab analytics'
      })
    }
  }
}