import { Router } from 'express'
import { BillingController } from '../controllers/billingController.js'
import { requireAuth } from '../middleware/auth.js'
import { rateLimit, keyExtractors } from '../middleware/rateLimit.js'

const router = Router()

// Rate limiting for billing endpoints
const billingRateLimit = rateLimit({
  windowSec: 60,  // 1 minute
  max: 10,        // 10 requests per minute per user
  keyFromReq: keyExtractors.byUserOrIP,
  message: 'Too many billing requests. Please slow down.'
})

// Create checkout session
router.post('/create-checkout-session',
  billingRateLimit,
  requireAuth,
  BillingController.createCheckoutSession as any
)

// Create customer portal session
router.post('/create-portal-session',
  billingRateLimit,
  requireAuth,
  BillingController.createPortalSession as any
)

// Stripe webhook endpoint (no auth required, handled by Stripe signature verification)
router.post('/webhook',
  BillingController.handleWebhook as any
)

// Get subscription status
router.get('/subscription-status',
  requireAuth,
  BillingController.getSubscriptionStatus as any
)

export default router