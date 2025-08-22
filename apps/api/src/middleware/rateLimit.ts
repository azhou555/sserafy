import { Request, Response, NextFunction } from 'express'
import { RedisService } from '../services/redisService.js'

/**
 * Generate Redis key for rate limiting
 */
const keyRate = (route: string, identifier: string, windowStart: number): string => {
  return `rate:${route}:${identifier}:${windowStart}`
}

export interface RateLimitOptions {
  windowSec: number
  max: number
  keyFromReq: (req: Request) => string
  message?: string
}

interface RateLimitInfo {
  count: number
  remaining: number
  resetTime: number
  windowStart: number
}

/**
 * Generic rate limiter middleware backed by Redis
 * Uses fixed window algorithm with INCR + EXPIRE
 */
export function rateLimit(options: RateLimitOptions) {
  const {
    windowSec,
    max,
    keyFromReq,
    message = 'Too many requests'
  } = options

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const route = req.route?.path || req.path
      const identifier = keyFromReq(req)
      
      // Calculate current window start (aligned to window boundaries)
      const now = Math.floor(Date.now() / 1000)
      const windowStart = Math.floor(now / windowSec) * windowSec
      
      // Generate Redis key
      const key = keyRate(route, identifier, windowStart)
      
      // Attempt to increment counter and set expiry
      let rateLimitInfo: RateLimitInfo
      
      try {
        // Use the specialized rate limit method
        const { count } = await RedisService.incrementRateLimit(key, windowSec)
        
        const remaining = Math.max(0, max - count)
        const resetTime = windowStart + windowSec
        
        rateLimitInfo = {
          count,
          remaining,
          resetTime,
          windowStart
        }
        
        console.log(`Rate limit check: ${key} - ${count}/${max} (window: ${windowStart})`)
        
      } catch (redisError) {
        // Redis error - fail open (allow request)
        console.error('Rate limiter Redis error, failing open:', redisError)
        
        // Set permissive values to allow the request
        rateLimitInfo = {
          count: 1,
          remaining: max - 1,
          resetTime: now + windowSec,
          windowStart: now
        }
      }
      
      // Add rate limit headers
      res.set({
        'X-RateLimit-Limit': max.toString(),
        'X-RateLimit-Remaining': rateLimitInfo.remaining.toString(),
        'X-RateLimit-Reset': rateLimitInfo.resetTime.toString(),
        'X-RateLimit-Window': windowSec.toString()
      })
      
      // Check if limit exceeded
      if (rateLimitInfo.count > max) {
        res.status(429).json({
          error: message,
          limit: max,
          window: windowSec,
          resetTime: rateLimitInfo.resetTime
        })
        return
      }
      
      // Continue to next middleware
      next()
      
    } catch (error) {
      // Unexpected error - fail open
      console.error('Rate limiter unexpected error, failing open:', error)
      next()
    }
  }
}

// Common key extractors
export const keyExtractors = {
  /**
   * Extract IP address from request
   */
  byIP: (req: Request): string => {
    return req.ip || 
           req.connection.remoteAddress || 
           req.socket.remoteAddress || 
           (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
           'unknown'
  },

  /**
   * Extract user ID from authenticated request
   */
  byUserId: (req: Request): string => {
    // Assumes user is attached to request by auth middleware
    return (req as any).user?.userId || 'anonymous'
  },

  /**
   * Extract user ID or fall back to IP
   */
  byUserOrIP: (req: Request): string => {
    const userId = (req as any).user?.userId
    return userId || keyExtractors.byIP(req)
  },

  /**
   * Create custom key extractor
   */
  custom: (extractor: (req: Request) => string) => extractor
}

// Predefined rate limit configurations
export const rateLimitPresets = {
  /**
   * Strict rate limit for authentication endpoints
   */
  auth: {
    windowSec: 900, // 15 minutes
    max: 5,         // 5 attempts per 15 minutes
    keyFromReq: keyExtractors.byUserOrIP,
    message: 'Too many authentication attempts. Please try again later.'
  },

  /**
   * General API rate limit
   */
  api: {
    windowSec: 60,  // 1 minute
    max: 100,       // 100 requests per minute
    keyFromReq: keyExtractors.byUserOrIP,
    message: 'Too many requests. Please slow down.'
  },

  /**
   * Strict rate limit for sensitive operations
   */
  sensitive: {
    windowSec: 3600, // 1 hour
    max: 10,         // 10 attempts per hour
    keyFromReq: keyExtractors.byUserOrIP,
    message: 'Too many attempts. Please try again later.'
  }
}