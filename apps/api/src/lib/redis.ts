import Redis from 'ioredis'
import logger from '../utils/logger.js'

let redis: Redis | null = null

const createRedisClient = (): Redis => {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'
  
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    enableOfflineQueue: false
  })

  client.on('connect', () => {
    logger.info('Redis connected')
  })

  client.on('error', (err) => {
    logger.error(`Redis error: ${err.message}`)
  })

  client.on('close', () => {
    logger.warn('Redis connection closed')
  })

  return client
}

export const getRedisClient = (): Redis => {
  if (!redis) {
    redis = createRedisClient()
  }
  return redis
}

export default getRedisClient