import { Request, Response } from 'express'
import passport from '../config/passport.js'
import { AuthResponse } from '../schemas/authSchemas.js'
import { 
  generateAccessToken, 
  generateRefreshToken, 
  verifyRefreshToken,
  revokeRefreshToken,
  TokenPayload 
} from '../utils/jwt.js'
import { db } from '../lib/db.js'

const isGoogleConfigured = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

export class OAuthController {
  // Google OAuth routes
  static googleAuth = (req: Request, res: Response) => {
    if (!isGoogleConfigured) {
      return res.status(501).json({
        error: 'Google OAuth not configured on this server',
      })
    }
    return passport.authenticate('google', {
      scope: ['profile', 'email']
    })(req, res)
  }

  static googleCallback = [
    (req: Request, res: Response, next: () => void) => {
      if (!isGoogleConfigured) {
        return res.status(501).json({
          error: 'Google OAuth not configured on this server',
        })
      }
      return passport.authenticate('google', { session: false })(req, res, next)
    },
    (req: Request, res: Response) => {
      try {
        const authResponse = req.user as AuthResponse
        
        // Redirect to frontend with tokens in URL params
        const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:3000'
        const redirectUrl = new URL('/', frontendUrl)
        redirectUrl.searchParams.set('token', authResponse.accessToken)
        redirectUrl.searchParams.set('refreshToken', authResponse.refreshToken)
        
        res.redirect(redirectUrl.toString())
      } catch (error) {
        console.error('Google callback error:', error)
        const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:3000'
        const errorUrl = new URL('/login', frontendUrl)
        errorUrl.searchParams.set('error', 'Authentication failed')
        res.redirect(errorUrl.toString())
      }
    }
  ]

  // Token refresh
  static async refresh(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body
      
      // Verify refresh token and rotate
      const payload = await verifyRefreshToken(refreshToken)
      
      // Revoke old session and create new one
      await revokeRefreshToken(payload.jti)
      
      // Generate new token pair
      const tokenPayload: TokenPayload = {
        userId: payload.userId,
        email: payload.email,
        firstName: payload.firstName,
        lastName: payload.lastName
      }
      
      const accessToken = generateAccessToken(tokenPayload)
      const newRefreshToken = await generateRefreshToken(tokenPayload)

      res.json({
        message: 'Tokens refreshed successfully',
        data: {
          accessToken,
          refreshToken: newRefreshToken,
        },
      })
    } catch (error) {
      console.error('Refresh error:', error)
      if (error instanceof Error && (error.message.includes('Invalid') || error.message.includes('expired'))) {
        return res.status(401).json({ error: 'Invalid or expired refresh token' })
      }
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  // Logout
  static async logout(req: Request, res: Response) {
    try {
      const { refreshToken } = req.body
      
      // Verify and extract JTI from refresh token
      const payload = await verifyRefreshToken(refreshToken)
      
      // Revoke the session
      await revokeRefreshToken(payload.jti)
      
      res.json({ message: 'Logout successful' })
    } catch (error) {
      console.error('Logout error:', error)
      // Even if verification fails, we should not throw an error
      // as the client should be able to logout regardless
      res.json({ message: 'Logout successful' })
    }
  }

  // Dev bypass (development only)
  static async devBypass(req: Request, res: Response) {
    if (process.env.NODE_ENV !== 'development') {
      return res.status(404).json({ error: 'Not found' })
    }

    try {
      // Create or get dev user
      let user = await db.user.findUnique({
        where: { email: 'dev@example.com' }
      })

      if (!user) {
        const defaultPreferences = {
          darkMode: false,
          defaultNotation: 'both'
        }

        user = await db.user.create({
          data: {
            email: 'dev@example.com',
            firstName: 'Dev',
            lastName: 'User',
            googleId: 'dev-bypass-user',
            provider: 'google',
            preferences: defaultPreferences,
            stripeCustomerId: 'dev-customer-id',
            subscriptionStatus: 'active',
            plan: 'premium'
          }
        })
      } else {
        // Update existing dev user to have premium status
        user = await db.user.update({
          where: { id: user.id },
          data: {
            stripeCustomerId: 'dev-customer-id',
            subscriptionStatus: 'active',
            plan: 'premium'
          }
        })
      }

      // Generate tokens
      const tokenPayload: TokenPayload = {
        userId: user.id,
        email: user.email,
        firstName: user.firstName || undefined,
        lastName: user.lastName || undefined
      }

      const accessToken = generateAccessToken(tokenPayload)
      const refreshToken = await generateRefreshToken(tokenPayload)

      res.json({
        message: 'Dev bypass login successful',
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName || undefined,
            lastName: user.lastName || undefined,
            preferences: user.preferences as any,
            createdAt: user.createdAt.toISOString()
          },
          accessToken,
          refreshToken,
        },
      })
    } catch (error) {
      console.error('Dev bypass error:', error)
      res.status(500).json({ error: 'Internal server error' })
    }
  }
}