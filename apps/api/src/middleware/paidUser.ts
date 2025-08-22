import { Request, Response, NextFunction } from 'express'
import { AuthRequest } from './auth.js'
import { prisma } from '../lib/db.js'
import logger from '../utils/logger.js'

/**
 * Middleware to require a paid/premium user
 * Should be used after requireAuth middleware
 */
export async function requirePaidUser(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    
    if (!userId) {
      return res.status(401).json({ 
        error: 'Authentication required',
        code: 'AUTHENTICATION_REQUIRED'
      })
    }

    // Get user's subscription status from database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscriptionStatus: true,
        plan: true
      }
    })

    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        code: 'USER_NOT_FOUND'
      })
    }

    // Check if user has an active paid subscription
    const isPaidUser = user.subscriptionStatus === 'active' && 
                       user.plan && 
                       user.plan !== 'free'

    if (!isPaidUser) {
      logger.info({ 
        userId, 
        subscriptionStatus: user.subscriptionStatus, 
        plan: user.plan 
      }, 'User access denied - premium subscription required')

      return res.status(403).json({
        error: 'Premium subscription required',
        code: 'PREMIUM_REQUIRED',
        subscriptionStatus: user.subscriptionStatus,
        plan: user.plan,
        upgradeUrl: process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/billing` : '/billing'
      })
    }

    // User is a paid subscriber, continue to next middleware
    logger.debug({ 
      userId, 
      subscriptionStatus: user.subscriptionStatus, 
      plan: user.plan 
    }, 'Premium user access granted')

    next()
  } catch (error) {
    logger.error({ error }, 'Error in requirePaidUser middleware')
    
    // In case of database errors, fail open temporarily but log the issue
    res.status(500).json({
      error: 'Unable to verify subscription status',
      code: 'SUBSCRIPTION_CHECK_FAILED'
    })
  }
}

/**
 * Middleware to check if user is paid but allow both free and paid users
 * Adds isPaidUser flag to request for conditional features
 */
export async function checkPaidUser(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const userId = req.user?.userId
    
    if (!userId) {
      // Not authenticated, continue without paid status
      req.user = { ...req.user, isPaidUser: false }
      return next()
    }

    // Get user's subscription status from database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        subscriptionStatus: true,
        plan: true
      }
    })

    if (!user) {
      req.user = { ...req.user, isPaidUser: false }
      return next()
    }

    // Check if user has an active paid subscription
    const isPaidUser = user.subscriptionStatus === 'active' && 
                       user.plan && 
                       user.plan !== 'free'

    // Add paid status to request
    req.user = { ...req.user, isPaidUser }

    logger.debug({ 
      userId, 
      isPaidUser,
      subscriptionStatus: user.subscriptionStatus, 
      plan: user.plan 
    }, 'User paid status checked')

    next()
  } catch (error) {
    logger.error({ error }, 'Error in checkPaidUser middleware')
    
    // In case of error, assume not paid and continue
    req.user = { ...req.user, isPaidUser: false }
    next()
  }
}