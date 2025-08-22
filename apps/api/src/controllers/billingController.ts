import { Request, Response } from 'express'
import { AuthRequest } from '../middleware/auth.js'
import { BillingService } from '../services/billingService.js'
import { stripe } from '../config/stripe.js'
import logger from '../utils/logger.js'

export class BillingController {
  /**
   * Create a Stripe checkout session
   */
  static async createCheckoutSession(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { priceId } = req.body

      if (!priceId) {
        return res.status(400).json({ error: 'Price ID is required' })
      }

      // Base URLs for success/cancel
      const baseUrl = process.env.FRONTEND_URL || 'https://localhost:3000'
      const successUrl = `${baseUrl}/billing?session_id={CHECKOUT_SESSION_ID}&success=true`
      const cancelUrl = `${baseUrl}/billing?cancelled=true`

      const session = await BillingService.createCheckoutSession({
        userId,
        priceId,
        successUrl,
        cancelUrl
      })

      res.json(session)
    } catch (error) {
      logger.error({ error }, 'Create checkout session failed')
      
      if (error instanceof Error) {
        if (error.message.includes('User not found')) {
          return res.status(404).json({ error: 'User not found' })
        }
      }

      res.status(500).json({ error: 'Failed to create checkout session' })
    }
  }

  /**
   * Create a Stripe customer portal session
   */
  static async createPortalSession(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const baseUrl = process.env.FRONTEND_URL || 'https://localhost:3000'
      const returnUrl = `${baseUrl}/billing`

      const session = await BillingService.createPortalSession({
        userId,
        returnUrl
      })

      res.json(session)
    } catch (error) {
      logger.error({ error }, 'Create portal session failed')
      
      if (error instanceof Error) {
        if (error.message.includes('no Stripe customer ID')) {
          return res.status(400).json({ 
            error: 'No subscription found. Please subscribe first.' 
          })
        }
      }

      res.status(500).json({ error: 'Failed to create portal session' })
    }
  }

  /**
   * Handle Stripe webhooks
   */
  static async handleWebhook(req: Request, res: Response) {
    const sig = req.headers['stripe-signature']
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET

    if (!sig || !webhookSecret) {
      logger.warn('Missing Stripe signature or webhook secret')
      return res.status(400).json({ error: 'Missing signature or webhook secret' })
    }

    let event

    try {
      // Verify the webhook signature
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret)
    } catch (error) {
      logger.error({ error }, 'Webhook signature verification failed')
      return res.status(400).json({ error: 'Invalid signature' })
    }

    try {
      // Process the webhook event
      await BillingService.handleWebhookEvent(event)
      
      logger.info({ eventType: event.type }, 'Webhook processed successfully')
      res.json({ received: true })
    } catch (error) {
      logger.error({ error, eventType: event.type }, 'Webhook processing failed')
      res.status(500).json({ error: 'Webhook processing failed' })
    }
  }

  /**
   * Get user's subscription status
   */
  static async getSubscriptionStatus(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const subscriptionStatus = await BillingService.getUserSubscriptionStatus(userId)
      res.json(subscriptionStatus)
    } catch (error) {
      logger.error({ error }, 'Get subscription status failed')
      res.status(500).json({ error: 'Failed to get subscription status' })
    }
  }
}