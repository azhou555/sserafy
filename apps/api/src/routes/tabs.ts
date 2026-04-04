import { Router, type IRouter } from 'express'
import { z } from 'zod'
import { cacheAside } from '../lib/redis.js'
import { prisma } from '../lib/prisma.js'
import { redisRateLimit } from '../lib/rateLimit.js'
import { requireAuth, requirePlan } from '../middleware/auth.js'
import { tabProvider } from '../providers/factory.js'
import type { FavoriteSummary } from '@guitar-world/types'

const router: IRouter = Router()

const tabsRateLimit = redisRateLimit({
  windowSec: 60,
  max: 30,
  prefix: 'tabs',
  identify: (req) => req.user?.id ?? req.ip ?? 'unknown',
})

const SearchSchema = z.object({
  q: z.string().min(1).max(200).default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  type: z.enum(['tab', 'chords', 'bass', 'drums']).optional(),
  difficulty: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
})

const FavoriteSchema = z.object({
  tabId: z.string().min(1),
  provider: z.string().min(1),
  providerTabId: z.string().min(1),
  title: z.string().min(1).max(500),
  artist: z.string().min(1).max(500),
  difficulty: z.string().optional(),
  type: z.string().default('tab'),
})

// ─── Search ───────────────────────────────────────────────────────────────────

router.get('/search', requireAuth, requirePlan('pro'), tabsRateLimit, async (req, res) => {
  const parsed = SearchSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { q, page, pageSize, type, difficulty } = parsed.data
  const normalizedQ = encodeURIComponent(q.toLowerCase())
  const cacheKey = `tab:search:${tabProvider.name}:${normalizedQ}:${page}`

  try {
    const result = await cacheAside(cacheKey, 900, () =>
      tabProvider.search({ q, page, pageSize, type, difficulty }),
    )
    res.json(result)
  } catch {
    res.status(502).json({ error: 'Tab provider unavailable' })
  }
})

// ─── Detail ───────────────────────────────────────────────────────────────────

router.get('/detail/:id', requireAuth, requirePlan('pro'), tabsRateLimit, async (req, res) => {
  const tabId = req.params.id
  if (!tabId) {
    res.status(400).json({ error: 'Tab ID required' })
    return
  }

  const provider = tabId.split(':')[0] ?? tabProvider.name
  const cacheKey = `tab:detail:${provider}:${tabId}`

  try {
    const result = await cacheAside(cacheKey, 7200, () => tabProvider.detail(tabId))
    res.json(result)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'NOT_FOUND') {
      res.status(404).json({ error: 'Tab not found' })
    } else {
      res.status(502).json({ error: 'Tab provider unavailable' })
    }
  }
})

// ─── Favorites: list ──────────────────────────────────────────────────────────

router.get('/favorites', requireAuth, async (req, res) => {
  try {
    const rows = await prisma.favorite.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    })

    const favorites: FavoriteSummary[] = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      tabId: `${r.provider}:${r.providerTabId}`,
      provider: r.provider,
      providerTabId: r.providerTabId,
      title: r.title,
      artist: r.artist,
      difficulty: r.difficulty,
      type: r.type,
      savedAt: r.createdAt.toISOString(),
    }))

    res.json({ favorites })
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

// ─── Favorites: save ──────────────────────────────────────────────────────────

router.post('/favorites', requireAuth, async (req, res) => {
  const parsed = FavoriteSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() })
    return
  }

  const { provider, providerTabId, title, artist, difficulty, type } = parsed.data
  const userId = req.user!.id

  try {
    const fav = await prisma.favorite.upsert({
      where: { userId_provider_providerTabId: { userId, provider, providerTabId } },
      update: { title, artist, difficulty, type },
      create: { userId, provider, providerTabId, title, artist, difficulty, type },
    })

    const result: FavoriteSummary = {
      id: fav.id,
      userId: fav.userId,
      tabId: `${fav.provider}:${fav.providerTabId}`,
      provider: fav.provider,
      providerTabId: fav.providerTabId,
      title: fav.title,
      artist: fav.artist,
      difficulty: fav.difficulty,
      type: fav.type,
      savedAt: fav.createdAt.toISOString(),
    }

    res.status(201).json(result)
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

// ─── Favorites: delete ────────────────────────────────────────────────────────

router.delete('/favorites/:favoriteId', requireAuth, async (req, res) => {
  const { favoriteId } = req.params
  const userId = req.user!.id

  try {
    const fav = await prisma.favorite.findUnique({ where: { id: favoriteId } })
    if (!fav) {
      res.status(404).json({ error: 'Favorite not found' })
      return
    }
    if (fav.userId !== userId) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }
    await prisma.favorite.delete({ where: { id: favoriteId } })
    res.json({ ok: true })
  } catch {
    res.status(503).json({ error: 'Service temporarily unavailable' })
  }
})

export default router
