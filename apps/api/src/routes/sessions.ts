import { Router } from 'express'
import { SessionController } from '../controllers/sessionController.js'
import { requireAuth } from '../middleware/auth.js'
import { requirePaidUser } from '../middleware/paidUser.js'
import { validateBody, validateParams, validateQuery } from '../middleware/validation.js'
import { createSessionSchema, getSessionsQuerySchema } from '../schemas/sessionSchemas.js'
import { rateLimit, keyExtractors } from '../middleware/rateLimit.js'

const router = Router()

// Rate limiting for session endpoints
const sessionRateLimit = rateLimit({
  windowSec: 60,  // 1 minute
  max: 20,        // 20 requests per minute per user
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many session requests. Please slow down.'
})

// More restrictive rate limit for creation
const createSessionRateLimit = rateLimit({
  windowSec: 60,  // 1 minute  
  max: 10,        // 10 session creations per minute per user
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many session creations. Please slow down.'
})

// Create new playback session - requires paid subscription
router.post('/',
  createSessionRateLimit,
  requireAuth,
  requirePaidUser,
  validateBody(createSessionSchema),
  SessionController.createSession as any
)

// Get user's sessions with filtering and pagination
router.get('/',
  sessionRateLimit,
  requireAuth,
  validateQuery(getSessionsQuerySchema),
  SessionController.getUserSessions as any
)

// Get session statistics/summary for user
router.get('/stats',
  sessionRateLimit,
  requireAuth,
  SessionController.getSessionStats as any
)

// Get analytics for a specific tab (by fileId or external tab)
router.get('/analytics',
  sessionRateLimit,
  requireAuth,
  validateQuery({} as any),
  SessionController.getTabAnalytics as any
)

// Get specific session by ID
router.get('/:id',
  sessionRateLimit,
  requireAuth,
  validateParams({} as any),
  SessionController.getSession as any
)

// Delete specific session
router.delete('/:id',
  sessionRateLimit,
  requireAuth,
  validateParams({} as any),
  SessionController.deleteSession as any
)

export default router