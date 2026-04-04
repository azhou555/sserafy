import express from 'express'
import cors from 'cors'
import { redisHealthCheck } from './lib/redis.js'
import authRouter from './routes/auth.js'
import tabsRouter from './routes/tabs.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors())
app.use(express.json())

// Health checks
app.get('/healthz', (_req, res) => {
  res.json({ status: 'ok' })
})

app.get('/healthz/redis', async (_req, res) => {
  const ok = await redisHealthCheck()
  if (ok) {
    res.json({ status: 'ok' })
  } else {
    res.status(503).json({ status: 'error', message: 'Redis unavailable' })
  }
})

// Routes
app.use('/auth', authRouter)
app.use('/tabs', tabsRouter)

app.get('/', (_req, res) => {
  res.json({
    message: 'Guitar World API',
    version: '1.0.0',
    endpoints: {
      health: '/healthz',
      redisHealth: '/healthz/redis',
      auth: '/auth/{register,login,refresh,logout}',
      tabs: '/tabs/{search,detail/:id,favorites}',
    },
  })
})

app.listen(PORT, () => {
  console.log(`Guitar World API running on port ${PORT}`)
})
