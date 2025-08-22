import { User } from '@prisma/client'
import { db } from '../lib/db.js'
import { 
  generateAccessToken, 
  generateRefreshToken, 
  TokenPayload 
} from '../utils/jwt.js'
import { AuthResponse } from '../schemas/authSchemas.js'

export interface GoogleProfile {
  id: string
  emails: [{ value: string }]
  name: { givenName?: string; familyName?: string }
}


export class OAuthService {
  static async handleGoogleCallback(profile: GoogleProfile): Promise<AuthResponse> {
    const email = profile.emails[0].value
    const googleId = profile.id
    const firstName = profile.name.givenName
    const lastName = profile.name.familyName

    // Check if user exists with Google ID
    let user = await db.user.findUnique({
      where: { googleId },
    })

    if (!user) {
      // Check if user exists with email (for account linking)
      const existingUser = await db.user.findUnique({
        where: { email },
      })

      if (existingUser) {
        // Link Google account to existing user
        user = await db.user.update({
          where: { id: existingUser.id },
          data: {
            googleId,
            provider: 'google',
          },
        })
      } else {
        // Create new user with default preferences
        const defaultPreferences = {
          darkMode: false,
          defaultNotation: 'both'
        }

        user = await db.user.create({
          data: {
            email,
            googleId,
            firstName,
            lastName,
            preferences: defaultPreferences,
            provider: 'google',
          },
        })
      }
    }

    return this.generateAuthResponse(user)
  }


  private static async generateAuthResponse(user: User): Promise<AuthResponse> {
    // Generate tokens
    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined
    }

    const accessToken = generateAccessToken(tokenPayload)
    const refreshToken = await generateRefreshToken(tokenPayload)

    console.log(`✅ OAuth user authenticated: ${user.email}`)

    return {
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
    }
  }
}