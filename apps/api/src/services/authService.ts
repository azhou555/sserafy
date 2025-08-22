import bcrypt from 'bcryptjs'
import { User } from '@prisma/client'
import { db } from '../lib/db.js'
import { 
  generateAccessToken, 
  generateRefreshToken, 
  verifyRefreshToken,
  rotateTokens,
  revokeRefreshToken,
  TokenPayload
} from '../utils/jwt.js'
import {
  RegisterInput,
  LoginInput,
  AuthResponse,
  RefreshResponse,
  UserResponse
} from '../schemas/authSchemas.js'

export class AuthService {
  /**
   * Hash password using bcrypt
   */
  static async hashPassword(password: string): Promise<string> {
    const saltRounds = 12
    return bcrypt.hash(password, saltRounds)
  }

  /**
   * Verify password against hash
   */
  static async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash)
  }

  /**
   * Register a new user
   */
  static async register(input: RegisterInput): Promise<AuthResponse> {
    const { email, password, firstName, lastName } = input

    // Check if user already exists
    const existingUser = await db.user.findUnique({
      where: { email }
    })

    if (existingUser) {
      throw new Error('User already exists with this email')
    }

    // Hash password
    const passwordHash = await this.hashPassword(password)

    // Create user with default preferences
    const defaultPreferences = {
      darkMode: false,
      defaultNotation: 'both'
    }

    const user = await db.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        preferences: defaultPreferences,
        provider: null, // Email/password auth
      }
    })

    // Generate tokens
    const tokenPayload: TokenPayload = {
      userId: user.id,
      email: user.email,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined
    }

    const accessToken = generateAccessToken(tokenPayload)
    const refreshToken = await generateRefreshToken(tokenPayload)

    console.log(`✅ User registered: ${user.email}`)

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
      refreshToken
    }
  }

  /**
   * Login user with email and password
   */
  static async login(input: LoginInput): Promise<AuthResponse> {
    const { email, password } = input

    // Find user by email
    const user = await db.user.findUnique({
      where: { email }
    })

    if (!user || !user.passwordHash) {
      throw new Error('Invalid email or password')
    }

    // Verify password
    const isValidPassword = await this.verifyPassword(password, user.passwordHash)
    if (!isValidPassword) {
      throw new Error('Invalid email or password')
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

    console.log(`✅ User logged in: ${user.email}`)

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
      refreshToken
    }
  }

  /**
   * Refresh access token using refresh token
   */
  static async refresh(refreshToken: string): Promise<RefreshResponse> {
    try {
      // Verify refresh token and rotate
      const { accessToken: newAccessToken, refreshToken: newRefreshToken } = 
        await rotateTokens(refreshToken)

      console.log(`✅ Tokens refreshed`)

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      }
    } catch (error) {
      console.error('Token refresh failed:', error)
      throw new Error('Invalid or expired refresh token')
    }
  }

  /**
   * Logout user by revoking refresh token
   */
  static async logout(refreshToken: string): Promise<void> {
    try {
      // Verify and extract JTI from refresh token
      const payload = await verifyRefreshToken(refreshToken)
      
      // Revoke the session
      await revokeRefreshToken(payload.jti)

      console.log(`✅ User logged out: ${payload.email}`)
    } catch (error) {
      // Even if verification fails, we should not throw an error
      // as the client should be able to logout regardless
      console.warn('Logout attempted with invalid token:', error)
    }
  }

  /**
   * Get user by ID
   */
  static async getUserById(userId: string): Promise<UserResponse | null> {
    const user = await db.user.findUnique({
      where: { id: userId }
    })

    if (!user) {
      return null
    }

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined,
      preferences: user.preferences as any,
      createdAt: user.createdAt.toISOString()
    }
  }

  /**
   * Update user password
   */
  static async updatePassword(
    userId: string, 
    currentPassword: string, 
    newPassword: string
  ): Promise<void> {
    const user = await db.user.findUnique({
      where: { id: userId }
    })

    if (!user || !user.passwordHash) {
      throw new Error('User not found')
    }

    // Verify current password
    const isValidPassword = await this.verifyPassword(currentPassword, user.passwordHash)
    if (!isValidPassword) {
      throw new Error('Current password is incorrect')
    }

    // Hash new password
    const newPasswordHash = await this.hashPassword(newPassword)

    // Update password
    await db.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash }
    })

    console.log(`✅ Password updated for user: ${user.email}`)
  }

  /**
   * Update user preferences
   */
  static async updatePreferences(
    userId: string, 
    preferences: any
  ): Promise<UserResponse> {
    const user = await db.user.update({
      where: { id: userId },
      data: { preferences }
    })

    console.log(`✅ Preferences updated for user: ${user.email}`)

    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined,
      preferences: user.preferences as any,
      createdAt: user.createdAt.toISOString()
    }
  }
}