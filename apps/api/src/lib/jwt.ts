import jwt from 'jsonwebtoken'
import { v4 as uuidv4 } from 'uuid'

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret'
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret'

const ACCESS_TTL_SEC = 15 * 60 // 15 minutes
const REFRESH_TTL_SEC = 7 * 24 * 60 * 60 // 7 days

export function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, ACCESS_SECRET, { expiresIn: ACCESS_TTL_SEC })
}

export function signRefreshToken(userId: string): { token: string; jti: string; expiresAt: Date } {
  const jti = uuidv4()
  const token = jwt.sign({ sub: userId, jti }, REFRESH_SECRET, { expiresIn: REFRESH_TTL_SEC })
  const expiresAt = new Date(Date.now() + REFRESH_TTL_SEC * 1000)
  return { token, jti, expiresAt }
}

export function verifyAccessToken(token: string): { sub: string } {
  return jwt.verify(token, ACCESS_SECRET) as { sub: string }
}

export function verifyRefreshToken(token: string): { sub: string; jti: string } {
  return jwt.verify(token, REFRESH_SECRET) as { sub: string; jti: string }
}

export const REFRESH_TTL_SEC_EXPORT = REFRESH_TTL_SEC
