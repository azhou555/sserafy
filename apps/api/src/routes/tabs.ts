import { Router } from 'express'
import { TabController } from '../controllers/tabController.js'
import { requireAuth } from '../middleware/auth.js'
import { requirePaidUser } from '../middleware/paidUser.js'
import { validateBody, validateParams } from '../middleware/validation.js'
import { tabSearchSchema, tabDetailSchema, tabFavoriteSchema } from '../schemas/tabSchemas.js'
import { rateLimit, keyExtractors } from '../middleware/rateLimit.js'

const router = Router()

// Rate limiting for tab endpoints - more restrictive for external API calls
const tabRateLimit = rateLimit({
  windowSec: 60,  // 1 minute
  max: 30,        // 30 requests per minute per user
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many tab requests. Please slow down.'
})

// Search tabs - requires paid subscription
router.post('/search',
  tabRateLimit,
  requireAuth,
  requirePaidUser,
  validateBody(tabSearchSchema),
  TabController.searchTabs as any
)

// Get tab details - requires paid subscription
router.post('/:id/detail',
  tabRateLimit,
  requireAuth,
  requirePaidUser,
  validateParams({} as any),
  validateBody(tabDetailSchema),
  TabController.getTabDetail as any
)

// Get user's favorite tabs
router.get('/favorites',
  requireAuth,
  TabController.getFavorites as any
)

// Add tab to favorites
router.post('/favorites',
  requireAuth,
  validateBody(tabFavoriteSchema),
  TabController.addFavorite as any
)

// Remove tab from favorites
router.delete('/favorites/:id',
  requireAuth,
  validateParams({} as any),
  TabController.removeFavorite as any
)

export default router