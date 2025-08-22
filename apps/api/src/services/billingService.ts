import { stripe, STRIPE_PRICE_IDS } from '../config/stripe.js'
import { prisma } from '../lib/db.js'
import logger from '../utils/logger.js'

export interface CreateCheckoutSessionParams {
  userId: string
  priceId: string
  successUrl: string
  cancelUrl: string
}

export interface CreatePortalSessionParams {
  userId: string
  returnUrl: string
}

export class BillingService {
  /**
   * Create a Stripe checkout session for subscription
   */
  static async createCheckoutSession(params: CreateCheckoutSessionParams) {
    const { userId, priceId, successUrl, cancelUrl } = params

    try {
      // Get user from database
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, email: true, stripeCustomerId: true }
      })

      if (!user) {
        throw new Error('User not found')
      }

      let customerId = user.stripeCustomerId

      // Create Stripe customer if doesn't exist
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            userId: user.id
          }
        })

        customerId = customer.id

        // Update user with Stripe customer ID
        await prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId: customerId }
        })

        logger.info({ userId, customerId }, 'Created Stripe customer')
      }

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        payment_method_types: ['card'],
        line_items: [
          {
            price: priceId,
            quantity: 1
          }
        ],
        mode: 'subscription',
        success_url: successUrl,
        cancel_url: cancelUrl,
        allow_promotion_codes: true,
        billing_address_collection: 'auto',
        metadata: {
          userId
        }
      })

      logger.info({ userId, sessionId: session.id }, 'Created checkout session')

      return {
        sessionId: session.id,
        url: session.url
      }
    } catch (error) {
      logger.error({ error, userId }, 'Failed to create checkout session')
      throw error
    }
  }

  /**
   * Create a Stripe customer portal session
   */
  static async createPortalSession(params: CreatePortalSessionParams) {
    const { userId, returnUrl } = params

    try {
      // Get user's Stripe customer ID
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { stripeCustomerId: true }
      })

      if (!user?.stripeCustomerId) {
        throw new Error('User has no Stripe customer ID')
      }

      // Create portal session
      const session = await stripe.billingPortal.sessions.create({
        customer: user.stripeCustomerId,
        return_url: returnUrl
      })

      logger.info({ userId, sessionId: session.id }, 'Created portal session')

      return {
        url: session.url
      }
    } catch (error) {
      logger.error({ error, userId }, 'Failed to create portal session')
      throw error
    }
  }

  /**
   * Handle Stripe webhook events
   */
  static async handleWebhookEvent(event: any) {
    logger.info({ eventType: event.type }, 'Processing Stripe webhook')

    try {
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdate(event.data.object)
          break

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object)
          break

        case 'invoice.payment_succeeded':
          await this.handlePaymentSucceeded(event.data.object)
          break

        case 'invoice.payment_failed':
          await this.handlePaymentFailed(event.data.object)
          break

        default:
          logger.info({ eventType: event.type }, 'Unhandled webhook event')
      }
    } catch (error) {
      logger.error({ error, eventType: event.type }, 'Failed to process webhook event')
      throw error
    }
  }

  /**
   * Handle subscription created/updated
   */
  private static async handleSubscriptionUpdate(subscription: any) {
    const customerId = subscription.customer
    const status = subscription.status
    const currentPeriodEnd = new Date(subscription.current_period_end * 1000)

    // Get user by Stripe customer ID
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId }
    })

    if (!user) {
      logger.warn({ customerId }, 'User not found for Stripe customer')
      return
    }

    // Determine plan from price ID
    const priceId = subscription.items.data[0]?.price?.id
    let plan = 'premium'

    if (priceId === STRIPE_PRICE_IDS.premium_yearly) {
      plan = 'premium-yearly'
    }

    // Update user subscription status
    await prisma.user.update({
      where: { id: user.id },
      data: {
        subscriptionStatus: status,
        plan,
        // You might want to add currentPeriodEnd field to User model
      }
    })

    logger.info({
      userId: user.id,
      status,
      plan,
      currentPeriodEnd
    }, 'Updated user subscription')
  }

  /**
   * Handle subscription deleted/cancelled
   */
  private static async handleSubscriptionDeleted(subscription: any) {
    const customerId = subscription.customer

    // Get user by Stripe customer ID
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId }
    })

    if (!user) {
      logger.warn({ customerId }, 'User not found for Stripe customer')
      return
    }

    // Update user to free plan
    await prisma.user.update({
      where: { id: user.id },
      data: {
        subscriptionStatus: 'cancelled',
        plan: 'free'
      }
    })

    logger.info({ userId: user.id }, 'User subscription cancelled')
  }

  /**
   * Handle successful payment
   */
  private static async handlePaymentSucceeded(invoice: any) {
    const customerId = invoice.customer

    // Get user by Stripe customer ID
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId }
    })

    if (!user) {
      logger.warn({ customerId }, 'User not found for Stripe customer')
      return
    }

    logger.info({
      userId: user.id,
      amount: invoice.amount_paid,
      invoiceId: invoice.id
    }, 'Payment succeeded')

    // You could send a success email here or update payment history
  }

  /**
   * Handle failed payment
   */
  private static async handlePaymentFailed(invoice: any) {
    const customerId = invoice.customer

    // Get user by Stripe customer ID
    const user = await prisma.user.findFirst({
      where: { stripeCustomerId: customerId }
    })

    if (!user) {
      logger.warn({ customerId }, 'User not found for Stripe customer')
      return
    }

    logger.warn({
      userId: user.id,
      invoiceId: invoice.id,
      attemptCount: invoice.attempt_count
    }, 'Payment failed')

    // You could send a failed payment email here or update user status
  }

  /**
   * Get user's subscription status from Stripe
   */
  static async getUserSubscriptionStatus(userId: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { stripeCustomerId: true, subscriptionStatus: true, plan: true }
      })

      if (!user?.stripeCustomerId) {
        return { status: 'no_subscription', plan: 'free' }
      }

      // Get active subscriptions from Stripe
      const subscriptions = await stripe.subscriptions.list({
        customer: user.stripeCustomerId,
        status: 'active',
        limit: 1
      })

      if (subscriptions.data.length === 0) {
        return { status: 'no_subscription', plan: 'free' }
      }

      const subscription = subscriptions.data[0]
      const priceId = subscription.items.data[0]?.price?.id
      let plan = 'premium'

      if (priceId === STRIPE_PRICE_IDS.premium_yearly) {
        plan = 'premium-yearly'
      }

      return {
        status: subscription.status,
        plan,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end
      }
    } catch (error) {
      logger.error({ error, userId }, 'Failed to get subscription status')
      throw error
    }
  }
}