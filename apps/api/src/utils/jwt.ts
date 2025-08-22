import jwt from 'jsonwebtoken'
import { randomBytes } from 'crypto'
import { RedisService } from '../services/redisService.js'

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '30m'
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '30d'

export interface TokenPayload {
  userId: string
  email: string
  firstName?: string
  lastName?: string
}

export interface RefreshTokenPayload extends TokenPayload {
  jti: string // JWT ID for session management
}

export interface SessionData {
  userId: string
  email: string
  createdAt: number
  lastUsed: number
}

/**
 * Generate a unique JTI (JWT ID) for refresh tokens
 */
function generateJTI(): string {
  return randomBytes(32).toString('hex')
}

/**
 * Generate access token (short-lived, no JTI needed)
 */
export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, ACCESS_SECRET, {
    expiresIn: ACCESS_EXPIRES_IN
  } as jwt.SignOptions)
}

/**
 * Generate refresh token with JTI and store session in Redis
 */
export async function generateRefreshToken(payload: TokenPayload): Promise<string> {
  const jti = generateJTI()
  const now = Date.now()
  
  // Create refresh token with JTI
  const refreshPayload: RefreshTokenPayload = {
    ...payload,
    jti
  }
  
  const refreshToken = jwt.sign(refreshPayload, REFRESH_SECRET, {
    expiresIn: REFRESH_EXPIRES_IN
  } as jwt.SignOptions)
  
  // Store session data in Redis
  const sessionData: SessionData = {
    userId: payload.userId,
    email: payload.email,
    createdAt: now,
    lastUsed: now
  }
  
  const sessionKey = `session:rt:${jti}`
  await RedisService.setWithTTL(sessionKey, sessionData, 30 * 24 * 60 * 60)
  
  console.log(`🔐 Created refresh token session: ${sessionKey}`)
  
  return refreshToken
}

/**
 * Verify access token
 */
export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as TokenPayload
}

/**
 * Verify refresh token and check Redis session
 */
export async function verifyRefreshToken(token: string): Promise<RefreshTokenPayload> {
  try {
    // Verify JWT signature and decode
    const payload = jwt.verify(token, REFRESH_SECRET) as RefreshTokenPayload
    
    if (!payload.jti) {
      throw new Error('Refresh token missing JTI')
    }
    
    // Check if session exists in Redis
    const sessionKey = `session:rt:${payload.jti}`
    const sessionData = await RedisService.get<SessionData>(sessionKey)
    
    if (!sessionData) {
      throw new Error('Session not found or expired')
    }
    
    // Update last used timestamp
    sessionData.lastUsed = Date.now()
    await RedisService.setWithTTL(sessionKey, sessionData, 30 * 24 * 60 * 60)
    
    console.log(`Verified refresh token session: ${sessionKey}`)
    
    return payload
  } catch (error) {
    console.error('Refresh token verification failed:', error)
    throw error
  }
}

/**
 * Revoke refresh token by deleting Redis session
 */
export async function revokeRefreshToken(jti: string): Promise<void> {
  const sessionKey = `session:rt:${jti}`
  await RedisService.del(sessionKey)
  const deleted = 1
  
  if (deleted > 0) {
    console.log(`Revoked refresh token session: ${sessionKey}`)
  } else {
    console.warn(`Session not found for revocation: ${sessionKey}`)
  }
}

/**
 * Generate a new token pair, rotating the JTI
 */
export async function rotateTokens(oldRefreshToken: string): Promise<{
  accessToken: string
  refreshToken: string
}> {
  // Verify old refresh token
  const oldPayload = await verifyRefreshToken(oldRefreshToken)
  
  // Revoke old session
  await revokeRefreshToken(oldPayload.jti)
  
  // Generate new token pair
  const tokenPayload: TokenPayload = {
    userId: oldPayload.userId,
    email: oldPayload.email,
    firstName: oldPayload.firstName,
    lastName: oldPayload.lastName
  }
  
  const accessToken = generateAccessToken(tokenPayload)
  const refreshToken = await generateRefreshToken(tokenPayload)
  
  console.log(`Rotated tokens for user: ${oldPayload.userId}`)
  
  return { accessToken, refreshToken }
}

/**
 * Get active session data from Redis
 */
export async function getSessionData(jti: string): Promise<SessionData | null> {
  const sessionKey = `session:rt:${jti}`
  return await RedisService.get<SessionData>(sessionKey)
}

/**
 * Revoke all sessions for a user (logout from all devices)
 */
export async function revokeAllUserSessions(userId: string): Promise<void> {
  // Note: This would require scanning Redis keys or maintaining a user->sessions mapping
  // For now, we'll implement single session revocation
  // In production, consider maintaining a user sessions index
  console.log(`Revoking all sessions for user: ${userId} (not implemented - single session only)`)
}