import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken } from '../lib/jwt.js'
import { redis } from '../lib/redis.js'
import { prisma } from '../lib/prisma.js'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: { id: string }
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid Authorization header' })
    return
  }
  try {
    const payload = verifyAccessToken(header.slice(7))
    req.user = { id: payload.sub }
    next()
  } catch {
    res.status(401).json({ error: 'Invalid or expired access token' })
  }
}

export function requirePlan(plan: 'pro') {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const userId = req.user!.id

    // Fast path: entitlement snapshot in Redis
    try {
      const cached = await redis.get(`entitlement:${userId}`)
      if (cached !== null) {
        const snap = JSON.parse(cached) as { plan: string }
        if (snap.plan !== plan) {
          res.status(403).json({ error: 'Pro subscription required' })
          return
        }
        next()
        return
      }
    } catch {
      // Redis unavailable — fall through to DB
    }

    // DB fallback
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { plan: true },
      })
      if (!user || user.plan !== plan) {
        res.status(403).json({ error: 'Pro subscription required' })
        return
      }
      // Cache for next call
      redis
        .set(`entitlement:${userId}`, JSON.stringify({ plan: user.plan }), 'EX', 600)
        .catch(() => {})
      next()
    } catch {
      res.status(503).json({ error: 'Service temporarily unavailable' })
    }
  }
}
