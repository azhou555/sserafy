import 'dotenv/config'
import express from 'express'
import https from 'https'
import fs from 'fs'
import path from 'path'
import cors from 'cors'
import passport from './config/passport.js'
import authRoutes from './routes/auth.js'
import preferencesRoutes from './routes/preferences.js'
import fileRoutes from './routes/files.js'
import billingRoutes from './routes/billing.js'
import tabRoutes from './routes/tabs.js'
import { localTabsRouter } from './routes/localTabs.js'
import sessionRoutes from './routes/sessions.js'
import RedisService from './services/redisService.js'
import { rateLimit, keyExtractors } from './middleware/rateLimit.js'
import { prisma } from './lib/db.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: ['https://localhost:3000', 'http://localhost:3000', 'https://localhost:5173', 'http://localhost:5173'],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['Authorization'],
  preflightContinue: false,
  optionsSuccessStatus: 204
}))

// Stripe webhook needs raw body, so process it before express.json()
app.use('/billing/webhook', express.raw({ type: 'application/json' }))
app.use(express.json())
app.use(passport.initialize())

// Debug CORS requests
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path} - Origin: ${req.headers.origin}`)
  next()
})

// Handle preflight requests
app.options('*', cors())

// Routes
app.use('/auth', authRoutes)
app.use('/me/preferences', preferencesRoutes)
app.use('/files', fileRoutes)
app.use('/billing', billingRoutes)
app.use('/tabs', tabRoutes)
app.use('/local-tabs', localTabsRouter)
app.use('/sessions', sessionRoutes)

app.get('/healthz', async (_req, res) => {
  try {
    // Check database connection
    await prisma.$queryRaw`SELECT 1`
    
    res.json({ 
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development'
    })
  } catch (error) {
    res.status(503).json({ 
      status: 'error',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Health check failed'
    })
  }
})

app.get('/healthz/redis', async (_req, res) => {
  try {
    const health = await RedisService.healthCheck()
    res.json(health)
  } catch (error) {
    res.json({ 
      ok: false, 
      info: { 
        error: error instanceof Error ? error.message : 'Unknown error' 
      } 
    })
  }
})

// Test route for rate limiting validation
app.get('/test/rl', 
  rateLimit({
    windowSec: 60,     // 1 minute window
    max: 5,            // 5 requests max
    keyFromReq: keyExtractors.byIP,
    message: 'Rate limit test exceeded'
  }),
  (_req, res) => {
    res.json({ 
      message: 'Rate limit test successful',
      timestamp: new Date().toISOString()
    })
  }
)

app.get('/', (_req, res) => {
  res.json({ 
    message: 'sserafy API',
    version: '1.0.0',
    endpoints: {
      health: '/healthz',
      healthRedis: '/healthz/redis',
      auth: {
        google: 'GET /auth/google',
        devBypass: 'POST /auth/dev-bypass (dev only)',
        refresh: 'POST /auth/refresh',
        logout: 'POST /auth/logout'
      },
      preferences: {
        get: 'GET /me/preferences',
        update: 'PUT /me/preferences'
      },
      files: {
        uploadUrl: 'POST /files/upload-url',
        confirmUpload: 'POST /files/confirm-upload',
        list: 'GET /files',
        get: 'GET /files/:fileId',
        delete: 'DELETE /files/:fileId'
      },
      billing: {
        createCheckout: 'POST /billing/create-checkout-session',
        createPortal: 'POST /billing/create-portal-session',
        webhook: 'POST /billing/webhook',
        status: 'GET /billing/subscription-status'
      },
      tabs: {
        search: 'POST /tabs/search',
        detail: 'POST /tabs/:id/detail',
        favorites: {
          list: 'GET /tabs/favorites',
          add: 'POST /tabs/favorites',
          remove: 'DELETE /tabs/favorites/:id'
        }
      },
      localTabs: {
        random: 'GET /local-tabs/random',
        genres: 'GET /local-tabs/genres',
        byGenre: 'GET /local-tabs/genre/:genre',
        popular: 'GET /local-tabs/popular',
        suggest: 'GET /local-tabs/suggest',
        content: 'GET /local-tabs/content/:id',
        stats: 'GET /local-tabs/stats',
        import: 'POST /local-tabs/import (auth)',
        importStatus: 'GET /local-tabs/import/status/:jobId (auth)',
        importJobs: 'GET /local-tabs/import/jobs (auth)',
        reimport: 'POST /local-tabs/reimport (auth)'
      },
      sessions: {
        list: 'GET /sessions',
        create: 'POST /sessions',
        get: 'GET /sessions/:id',
        delete: 'DELETE /sessions/:id',
        stats: 'GET /sessions/stats',
        analytics: 'GET /sessions/analytics'
      }
    }
  })
})

// Handle favicon requests
app.get('/favicon.ico', (_req, res) => {
  res.status(204).end()
})

// Error handling middleware
app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', error)
  res.status(500).json({ error: 'Internal server error' })
})

// HTTPS Configuration
const isDevelopment = process.env.NODE_ENV !== 'production'

if (isDevelopment) {
  try {
    // Use HTTPS in development with local certificates
    const httpsOptions = {
      key: fs.readFileSync(path.join(process.cwd(), 'localhost+2-key.pem')),
      cert: fs.readFileSync(path.join(process.cwd(), 'localhost+2.pem'))
    }

    https.createServer(httpsOptions, app).listen(PORT, () => {
      console.log(` sserafy API running on https://localhost:${PORT}`)
    })
  } catch (error) {
    console.warn('SSL certificates not found, falling back to HTTP')
    app.listen(PORT, () => {
      console.log(`⚠️  sserafy API running on http://localhost:${PORT} (no SSL)`)
    })
  }
} else {
  // Use HTTP in production (handled by reverse proxy/load balancer)
  app.listen(PORT, () => {
    console.log(`sserafy API running on port ${PORT}`)
  })
}

export default app