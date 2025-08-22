import { Router } from 'express'
import { AuthController } from '../controllers/authController.js'
import { OAuthController } from '../controllers/oauthController.js'
import { validateBody } from '../middleware/validation.js'
import { 
  registerSchema, 
  loginSchema, 
  refreshSchema, 
  logoutSchema 
} from '../schemas/authSchemas.js'
import { rateLimit, keyExtractors } from '../middleware/rateLimit.js'

const router = Router()

// Rate limiting configurations for different auth endpoints
const authRateLimit = rateLimit({
  windowSec: 900, // 15 minutes
  max: 5,         // 5 attempts per 15 minutes
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many authentication attempts. Please try again later.'
})

const generalRateLimit = rateLimit({
  windowSec: 60,  // 1 minute
  max: 10,        // 10 requests per minute
  keyFromReq: keyExtractors.byIP,
  message: 'Too many requests. Please slow down.'
})

// Email/Password Authentication
router.post('/register', 
  authRateLimit, 
  validateBody(registerSchema), 
  AuthController.register
)

router.post('/login', 
  authRateLimit, 
  validateBody(loginSchema), 
  AuthController.login
)

router.post('/refresh', 
  generalRateLimit, 
  validateBody(refreshSchema), 
  AuthController.refresh
)

router.post('/logout', 
  validateBody(logoutSchema), 
  AuthController.logout // No rate limit for logout
)

// Google OAuth (legacy support)
router.get('/google', authRateLimit, OAuthController.googleAuth)
router.get('/google/callback', authRateLimit, ...OAuthController.googleCallback)

// Dev bypass (only in development)
if (process.env.NODE_ENV === 'development') {
  router.post('/dev-bypass', authRateLimit, OAuthController.devBypass)
}

export default router