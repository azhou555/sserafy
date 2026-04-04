import { Request, Response, NextFunction } from 'express'
import { redis } from './redis.js'

interface RateLimitOptions {
  /** Window size in seconds */
  windowSec: number
  /** Max requests per window */
  max: number
  /** Key prefix */
  prefix: string
  /** How to identify the caller */
  identify?: (req: Request) => string
}

export function redisRateLimit(opts: RateLimitOptions) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const id = opts.identify ? opts.identify(req) : (req.ip ?? 'unknown')
    const windowStart = Math.floor(Date.now() / 1000 / opts.windowSec)
    const key = `rate:${opts.prefix}:${id}:${windowStart}`

    try {
      const count = await redis.incr(key)
      if (count === 1) {
        await redis.expire(key, opts.windowSec)
      }
      if (count > opts.max) {
        res.status(429).json({ error: 'Too many requests. Please try again later.' })
        return
      }
    } catch {
      // Redis unavailable — allow request through (fail open)
    }

    next()
  }
}
