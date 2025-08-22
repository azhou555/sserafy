import { Request, Response } from 'express'
import { AuthRequest } from '../middleware/auth.js'
import { TabService } from '../services/tabService.js'
import { 
  TabSearchRequest, 
  TabDetailRequest, 
  TabFavoriteRequest 
} from '../schemas/tabSchemas.js'

export class TabController {
  static async searchTabs(req: AuthRequest & Request<Record<string, never>, Record<string, never>, TabSearchRequest>, res: Response) {
    console.log('Received search request:', req.body)
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const searchParams = req.body
      console.log('About to call TabService.searchTabs')
      const results = await TabService.searchTabs(searchParams, userId)
      console.log('TabService.searchTabs completed, results:', { tabCount: results.tabs.length, cached: results.cached })
      
      res.json({
        data: results.tabs,
        pagination: results.pagination,
        cached: results.cached || false
      })
    } catch (error) {
      console.error('Tab search error:', error)
      
      if (error instanceof Error) {
        if (error.message.includes('API_ERROR')) {
          return res.status(502).json({
            error: 'External service temporarily unavailable',
            code: 'EXTERNAL_API_ERROR'
          })
        }
        
        if (error.message.includes('RATE_LIMIT')) {
          return res.status(429).json({
            error: 'Rate limit exceeded on external service',
            code: 'EXTERNAL_RATE_LIMIT'
          })
        }
      }
      
      res.status(500).json({
        error: 'Failed to search tabs'
      })
    }
  }

  static async getTabDetail(req: AuthRequest & Request<{ id: string }, Record<string, never>, TabDetailRequest>, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { id } = req.params
      const { provider } = req.body
      
      const tabDetail = await TabService.getTabDetail(id, provider, userId)
      
      if (!tabDetail) {
        return res.status(404).json({ 
          error: 'Tab not found',
          code: 'TAB_NOT_FOUND' 
        })
      }
      
      res.json({
        data: tabDetail,
        cached: tabDetail.cached || false
      })
    } catch (error) {
      console.error('Tab detail error:', error)
      
      if (error instanceof Error) {
        if (error.message.includes('API_ERROR')) {
          return res.status(502).json({
            error: 'External service temporarily unavailable',
            code: 'EXTERNAL_API_ERROR'
          })
        }
      }
      
      res.status(500).json({
        error: 'Failed to get tab details'
      })
    }
  }

  static async getFavorites(req: AuthRequest, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const favorites = await TabService.getFavorites(userId)
      
      res.json({
        data: favorites
      })
    } catch (error) {
      console.error('Get favorites error:', error)
      res.status(500).json({
        error: 'Failed to get favorite tabs'
      })
    }
  }

  static async addFavorite(req: AuthRequest & Request<Record<string, never>, Record<string, never>, TabFavoriteRequest>, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const favoriteData = req.body
      const favorite = await TabService.addFavorite(userId, favoriteData)
      
      res.status(201).json({
        message: 'Tab added to favorites',
        data: favorite
      })
    } catch (error) {
      console.error('Add favorite error:', error)
      
      if (error instanceof Error) {
        if (error.message.includes('already exists') || error.message.includes('Unique constraint')) {
          return res.status(409).json({
            error: 'Tab already in favorites',
            code: 'ALREADY_FAVORITED'
          })
        }
      }
      
      res.status(500).json({
        error: 'Failed to add tab to favorites'
      })
    }
  }

  static async removeFavorite(req: AuthRequest & Request<{ id: string }>, res: Response) {
    try {
      const userId = req.user?.userId
      if (!userId) {
        return res.status(401).json({ error: 'User not authenticated' })
      }

      const { id } = req.params
      const success = await TabService.removeFavorite(userId, id)
      
      if (!success) {
        return res.status(404).json({
          error: 'Favorite not found',
          code: 'FAVORITE_NOT_FOUND'
        })
      }
      
      res.json({
        message: 'Tab removed from favorites'
      })
    } catch (error) {
      console.error('Remove favorite error:', error)
      res.status(500).json({
        error: 'Failed to remove tab from favorites'
      })
    }
  }
}