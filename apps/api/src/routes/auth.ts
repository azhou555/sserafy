import { Router, type IRouter } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { redis } from '../lib/redis.js'
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  REFRESH_TTL_SEC_EXPORT as REFRESH_TTL_SEC,
} from '../lib/jwt.js'
import { redisRateLimit } from '../lib/rateLimit.js'

const router: IRouter = Router()

const authRateLimit = redisRateLimit({
  windowSec: 60,
  max: 10,
  prefix: 'auth',
})

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
})

// POST /auth/register
router.post('/register', authRateLimit, async (req, res) => {
  const parsed = RegisterSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { email, password } = parsed.data

  try {
    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) {
      res.status(409).json({ error: 'Email already registered' })
      return
    }

    const passwordHash = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({ data: { email, passwordHash } })

    const accessToken = signAccessToken(user.id)
    const { token: refreshToken, jti, expiresAt } = signRefreshToken(user.id)

    await prisma.refreshToken.create({ data: { jti, userId: user.id, expiresAt } })
    await redis.set(`session:rt:${jti}`, user.id, 'EX', REFRESH_TTL_SEC).catch(() => {})

    res.status(201).json({ accessToken, refreshToken })
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

// POST /auth/login
router.post('/login', authRateLimit, async (req, res) => {
  const parsed = LoginSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { email, password } = parsed.data

  try {
    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      res.status(401).json({ error: 'Invalid credentials' })
      return
    }

    const accessToken = signAccessToken(user.id)
    const { token: refreshToken, jti, expiresAt } = signRefreshToken(user.id)

    await prisma.refreshToken.create({ data: { jti, userId: user.id, expiresAt } })
    await redis.set(`session:rt:${jti}`, user.id, 'EX', REFRESH_TTL_SEC).catch(() => {})

    res.json({ accessToken, refreshToken })
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

// POST /auth/refresh
router.post('/refresh', authRateLimit, async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string }
  if (!refreshToken) {
    res.status(400).json({ error: 'refreshToken required' })
    return
  }

  let payload: { sub: string; jti: string }
  try {
    payload = verifyRefreshToken(refreshToken)
  } catch {
    res.status(401).json({ error: 'Invalid or expired refresh token' })
    return
  }

  try {
    // Check JTI allowlist in Redis (fast path)
    const cached = await redis.get(`session:rt:${payload.jti}`).catch(() => null)
    if (cached === null) {
      const stored = await prisma.refreshToken.findUnique({ where: { jti: payload.jti } })
      if (!stored || stored.expiresAt < new Date()) {
        res.status(401).json({ error: 'Refresh token revoked or expired' })
        return
      }
    }

    // Rotate: revoke old JTI, issue new tokens
    await prisma.refreshToken.delete({ where: { jti: payload.jti } }).catch(() => {})
    await redis.del(`session:rt:${payload.jti}`).catch(() => {})

    const accessToken = signAccessToken(payload.sub)
    const { token: newRefreshToken, jti: newJti, expiresAt } = signRefreshToken(payload.sub)

    await prisma.refreshToken.create({ data: { jti: newJti, userId: payload.sub, expiresAt } })
    await redis.set(`session:rt:${newJti}`, payload.sub, 'EX', REFRESH_TTL_SEC).catch(() => {})

    res.json({ accessToken, refreshToken: newRefreshToken })
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

// POST /auth/logout
router.post('/logout', authRateLimit, async (req, res) => {
  const { refreshToken } = req.body as { refreshToken?: string }
  if (!refreshToken) {
    res.status(400).json({ error: 'refreshToken required' })
    return
  }

  try {
    const payload = verifyRefreshToken(refreshToken)
    await prisma.refreshToken.delete({ where: { jti: payload.jti } }).catch(() => {})
    await redis.del(`session:rt:${payload.jti}`).catch(() => {})
  } catch {
    // Token invalid or already gone — treat as success
  }

  res.json({ ok: true })
})

export default router
