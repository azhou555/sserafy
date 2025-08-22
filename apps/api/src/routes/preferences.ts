import { Router } from 'express'
import { PreferencesController } from '../controllers/preferencesController.js'
import { validateBody } from '../middleware/validation.js'
import { authenticateToken } from '../middleware/auth.js'
import { updatePreferencesSchema } from '../schemas/preferencesSchemas.js'

const router = Router()

// Skip auth for OPTIONS requests (CORS preflight)
router.use((req, res, next) => {
  if (req.method === 'OPTIONS') {
    return next()
  }
  return authenticateToken(req, res, next)
})

// GET /me/preferences
router.get('/', PreferencesController.getPreferences as any)

// PUT /me/preferences
router.put('/', 
  validateBody(updatePreferencesSchema),
  PreferencesController.updatePreferences as any
)

export default router