import { Response } from 'express'
import { PreferencesService } from '../services/preferencesService.js'

export class PreferencesController {
  static async getPreferences(req: { user?: { userId: string } }, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' })
      }

      const preferences = await PreferencesService.getUserPreferences(userId)
      
      res.json({
        message: 'Preferences retrieved successfully',
        data: preferences,
      })
    } catch (error) {
      console.error('Get preferences error:', error)
      
      if (error instanceof Error && error.message === 'User not found') {
        return res.status(404).json({ error: 'User not found' })
      }
      
      res.status(500).json({ error: 'Internal server error' })
    }
  }

  static async updatePreferences(req: { user?: { userId: string }; body: { darkMode?: boolean; defaultNotation?: 'tab' | 'standard' | 'both' } }, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'Unauthorized' })
      }

      const preferences = await PreferencesService.updateUserPreferences(userId, req.body)
      
      res.json({
        message: 'Preferences updated successfully',
        data: preferences,
      })
    } catch (error) {
      console.error('Update preferences error:', error)
      
      if (error instanceof Error && error.message === 'User not found') {
        return res.status(404).json({ error: 'User not found' })
      }
      
      res.status(500).json({ error: 'Internal server error' })
    }
  }
}