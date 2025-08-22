import { Request, Response } from 'express'
import { AuthService } from '../services/authService.js'
import { 
  RegisterInput, 
  LoginInput, 
  RefreshInput, 
  LogoutInput 
} from '../schemas/authSchemas.js'

export class AuthController {
  static async register(req: Request<Record<string, never>, Record<string, never>, RegisterInput>, res: Response) {
    try {
      const result = await AuthService.register(req.body)
      
      res.status(201).json({
        message: 'User registered successfully',
        data: result,
      })
    } catch (error) {
      console.error('Registration error:', error)
      
      if (error instanceof Error) {
        if (error.message.includes('already exists')) {
          return res.status(409).json({
            error: 'User already exists with this email',
          })
        }
        
        // Handle validation errors from Zod or bcrypt
        if (error.message.includes('Password') || error.message.includes('validation')) {
          return res.status(400).json({
            error: error.message,
          })
        }
      }
      
      res.status(500).json({
        error: 'Internal server error',
      })
    }
  }

  static async login(req: Request<Record<string, never>, Record<string, never>, LoginInput>, res: Response) {
    try {
      const result = await AuthService.login(req.body)
      
      res.status(200).json({
        message: 'Login successful',
        data: result,
      })
    } catch (error) {
      console.error('Login error:', error)
      
      if (error instanceof Error && error.message === 'Invalid email or password') {
        return res.status(401).json({
          error: 'Invalid email or password',
        })
      }
      
      res.status(500).json({
        error: 'Internal server error',
      })
    }
  }

  static async refresh(req: Request<Record<string, never>, Record<string, never>, RefreshInput>, res: Response) {
    try {
      const result = await AuthService.refresh(req.body.refreshToken)
      
      res.status(200).json({
        message: 'Tokens refreshed successfully',
        data: result,
      })
    } catch (error) {
      console.error('Refresh error:', error)
      
      if (error instanceof Error) {
        if (error.message.includes('Invalid') || 
            error.message.includes('expired') ||
            error.message.includes('Session not found')) {
          return res.status(401).json({
            error: 'Invalid or expired refresh token',
          })
        }
      }
      
      res.status(500).json({
        error: 'Internal server error',
      })
    }
  }

  static async logout(req: Request<Record<string, never>, Record<string, never>, LogoutInput>, res: Response) {
    try {
      await AuthService.logout(req.body.refreshToken)
      
      res.status(200).json({
        message: 'Logout successful',
      })
    } catch (error) {
      console.error('Logout error:', error)
      
      // Logout should always succeed from client perspective
      // Even if token is invalid, we consider it "logged out"
      res.status(200).json({
        message: 'Logout successful',
      })
    }
  }
}