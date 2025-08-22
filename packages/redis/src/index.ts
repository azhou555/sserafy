import Redis, { RedisOptions } from 'ioredis'
import { TTL, KEY_PREFIX } from './constants'

// Redis client singleton
let redisClient: Redis | null = null
let isConnected = false
let isConnecting = false

// Environment configuration
interface RedisConfig {
  url?: string
  tls?: boolean
  ca?: string
  username?: string
  password?: string
}

function getRedisConfig(): RedisConfig {
  return {
    url: process.env.REDIS_URL,
    tls: process.env.REDIS_TLS === 'true',
    ca: process.env.REDIS_CA,
    username: process.env.REDIS_USERNAME,
    password: process.env.REDIS_PASSWORD,
  }
}

function createRedisClient(): Redis {
  const config = getRedisConfig()
  
  const options: RedisOptions = {
    lazyConnect: true,
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    connectTimeout: 10000,
    commandTimeout: 5000,
  }

  // Configure TLS if enabled
  if (config.tls) {
    options.tls = {
      checkServerIdentity: () => undefined, // Allow self-signed certs in dev
    }
    
    if (config.ca) {
      options.tls.ca = config.ca
    }
  }

  // Add authentication if provided
  if (config.username) {
    options.username = config.username
  }
  if (config.password) {
    options.password = config.password
  }

  let client: Redis

  if (config.url) {
    client = new Redis(config.url, options)
  } else {
    // Fallback to localhost
    client = new Redis({
      ...options,
      host: 'localhost',
      port: 6379,
    })
  }

  // Connection event handlers
  client.on('ready', () => {
    isConnected = true
    isConnecting = false
  })

  client.on('error', (error) => {
    isConnected = false
    isConnecting = false
  })

  client.on('close', () => {
    isConnected = false
  })

  client.on('reconnecting', () => {
    isConnecting = true
  })

  return client
}

// Get or create Redis client singleton
export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = createRedisClient()
  }
  return redisClient
}

// Direct access to Redis client (use with caution)
export const redis = getRedisClient()

// Helper to ensure connection
async function ensureConnection(): Promise<boolean> {
  try {
    if (!isConnected && !isConnecting) {
      isConnecting = true
      await redis.connect()
    }
    return isConnected
  } catch (error) {
    console.error('Failed to connect to Redis:', error)
    isConnected = false
    isConnecting = false
    return false
  }
}

// JSON helpers
export async function jsonGet<T>(key: string): Promise<T | null> {
  try {
    if (!(await ensureConnection())) {
      return null
    }

    const value = await redis.get(key)
    if (value === null) {
      return null
    }
    
    return JSON.parse(value) as T
  } catch (error) {
    console.error(`Redis jsonGet error for key ${key}:`, error)
    return null
  }
}

export async function jsonSet(key: string, value: any, ttlSec?: number): Promise<void> {
  try {
    if (!(await ensureConnection())) {
      return
    }

    const serialized = JSON.stringify(value)
    
    if (ttlSec) {
      await redis.setex(key, ttlSec, serialized)
    } else {
      await redis.set(key, serialized)
    }
  } catch (error) {
    console.error(`Redis jsonSet error for key ${key}:`, error)
  }
}

export async function del(key: string): Promise<number> {
  try {
    if (!(await ensureConnection())) {
      return 0
    }

    return await redis.del(key)
  } catch (error) {
    console.error(`Redis del error for key ${key}:`, error)
    return 0
  }
}

// Health check
export async function healthCheck(): Promise<{ ok: boolean; info?: any }> {
  try {
    if (!(await ensureConnection())) {
      return { ok: false, info: 'Connection failed' }
    }

    const start = Date.now()
    const result = await redis.ping()
    const latency = Date.now() - start

    if (result === 'PONG') {
      return {
        ok: true,
        info: {
          status: 'connected',
          latency: `${latency}ms`,
          version: await redis.info('server').then(info => 
            info.split('\n').find(line => line.startsWith('redis_version:'))?.split(':')[1]?.trim()
          ).catch(() => 'unknown')
        }
      }
    }

    return { ok: false, info: 'Ping failed' }
  } catch (error) {
    return { 
      ok: false, 
      info: {
        error: error instanceof Error ? error.message : 'Unknown error',
        connected: isConnected
      }
    }
  }
}

// Cache-aside pattern helper
export async function withCacheAside<T>(
  key: string,
  ttlSec: number,
  loader: () => Promise<T>
): Promise<T> {
  try {
    // Try to get from cache first
    const cached = await jsonGet<T>(key)
    if (cached !== null) {
      return cached
    }
  } catch (error) {
    console.warn(`Cache read failed for key ${key}, falling back to loader:`, error)
  }

  // Load from source
  const result = await loader()

  // Try to cache the result (fire and forget)
  try {
    await jsonSet(key, result, ttlSec)
  } catch (error) {
    console.warn(`Cache write failed for key ${key}:`, error)
  }

  return result
}

// Key factory functions
export function keyTabDetail(provider: string, id: string): string {
  return `${KEY_PREFIX.TAB_DETAIL}:${provider}:${id}`
}

export function keyTabSearch(provider: string, q: string, page: number): string {
  // Create a simple hash of the query for cache key stability
  const queryHash = Buffer.from(q).toString('base64').replace(/[/+=]/g, '').substring(0, 16)
  return `${KEY_PREFIX.TAB_SEARCH}:${provider}:${queryHash}:${page}`
}

export function keyUserPrefs(userId: string): string {
  return `${KEY_PREFIX.USER_PREFS}:${userId}`
}

export function keyEntitlement(userId: string): string {
  return `${KEY_PREFIX.ENTITLEMENT}:${userId}`
}

export function keyUploadSigned(fileId: string): string {
  return `${KEY_PREFIX.UPLOAD_SIGNED}:${fileId}`
}

export function keyRate(route: string, id: string, windowStart: number): string {
  return `${KEY_PREFIX.RATE}:${route}:${id}:${windowStart}`
}

export function keySessionRT(jti: string): string {
  return `${KEY_PREFIX.SESSION_RT}:${jti}`
}

export function keyPresenceRoom(fileId: string): string {
  return `${KEY_PREFIX.PRESENCE_ROOM}:${fileId}`
}

export function keyPresenceHeartbeat(userId: string): string {
  return `${KEY_PREFIX.PRESENCE_HEARTBEAT}:${userId}`
}

// Export TTL constants for convenience
export { TTL }

// Graceful shutdown
export async function shutdown(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit()
      console.log('Redis client shutdown gracefully')
    } catch (error) {
      console.error('Error during Redis shutdown:', error)
    } finally {
      redisClient = null
      isConnected = false
      isConnecting = false
    }
  }
}