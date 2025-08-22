import express from 'express'
import { LocalTabProvider } from '../services/localTabProvider.js'
import { TabImportService } from '../services/tabImportService.js'
import { queueTabImport, getImportJobStatus, getImportJobs } from '../services/jobs/tabImportJob.js'
import { authenticateToken } from '../middleware/auth.js'
import logger from '../utils/logger.js'

const router = express.Router()

/**
 * GET /api/local-tabs/random
 * Get random tabs for discovery
 */
router.get('/random', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 12
    const tabs = await LocalTabProvider.getRandomTabs(limit)
    
    res.json({ tabs })
  } catch (error) {
    logger.error('Error fetching random tabs', { error })
    res.status(500).json({ error: 'Failed to fetch random tabs' })
  }
})

/**
 * GET /api/local-tabs/genres
 * Get available genres with counts
 */
router.get('/genres', async (req, res) => {
  try {
    const genres = await LocalTabProvider.getGenres()
    res.json({ genres })
  } catch (error) {
    logger.error('Error fetching genres', { error })
    res.status(500).json({ error: 'Failed to fetch genres' })
  }
})

/**
 * GET /api/local-tabs/genre/:genre
 * Get tabs by genre with pagination
 */
router.get('/genre/:genre', async (req, res) => {
  try {
    const { genre } = req.params
    const page = parseInt(req.query.page as string) || 1
    const limit = parseInt(req.query.limit as string) || 20
    
    const result = await LocalTabProvider.getTabsByGenre(genre, page, limit)
    res.json(result)
  } catch (error) {
    logger.error('Error fetching tabs by genre', { genre: req.params.genre, error })
    res.status(500).json({ error: 'Failed to fetch tabs by genre' })
  }
})

/**
 * GET /api/local-tabs/popular
 * Get popular/trending tabs
 */
router.get('/popular', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20
    const tabs = await LocalTabProvider.getPopularTabs(limit)
    
    res.json({ tabs })
  } catch (error) {
    logger.error('Error fetching popular tabs', { error })
    res.status(500).json({ error: 'Failed to fetch popular tabs' })
  }
})

/**
 * GET /api/local-tabs/suggest
 * Get search suggestions/autocomplete
 */
router.get('/suggest', async (req, res) => {
  try {
    const query = req.query.q as string
    const limit = parseInt(req.query.limit as string) || 10
    
    if (!query || query.length < 2) {
      return res.json({ suggestions: [] })
    }
    
    const suggestions = await LocalTabProvider.getSearchSuggestions(query, limit)
    res.json({ suggestions })
  } catch (error) {
    logger.error('Error fetching search suggestions', { query: req.query.q, error })
    res.status(500).json({ error: 'Failed to fetch suggestions' })
  }
})

/**
 * GET /api/local-tabs/content/:id
 * Get alphatab content for a specific tab
 */
router.get('/content/:id', async (req, res) => {
  try {
    const { id } = req.params
    const content = await LocalTabProvider.getTabContent(id)
    
    if (!content) {
      return res.status(404).json({ error: 'Tab content not found' })
    }
    
    res.json({ content })
  } catch (error) {
    logger.error('Error fetching tab content', { id: req.params.id, error })
    res.status(500).json({ error: 'Failed to fetch tab content' })
  }
})

/**
 * GET /api/local-tabs/stats
 * Get import statistics and database overview
 */
router.get('/stats', async (req, res) => {
  try {
    const stats = await TabImportService.getImportStats()
    res.json(stats)
  } catch (error) {
    logger.error('Error fetching tab stats', { error })
    res.status(500).json({ error: 'Failed to fetch statistics' })
  }
})

// === ADMIN ROUTES (require authentication) ===

/**
 * POST /api/local-tabs/import
 * Queue a tab import job (admin only)
 */
router.post('/import', authenticateToken, async (req, res) => {
  try {
    // TODO: Add admin role check
    const { sourcePrefix = 'tabs/import/', batchSize = 100 } = req.body
    const userId = req.user?.userId
    
    logger.info('Queueing tab import', { sourcePrefix, batchSize, userId })
    
    const job = await queueTabImport(sourcePrefix, batchSize, userId)
    
    res.json({ 
      jobId: job.id,
      message: 'Import job queued successfully',
      status: 'queued'
    })
  } catch (error) {
    logger.error('Error queueing import job', { error })
    res.status(500).json({ error: 'Failed to queue import job' })
  }
})

/**
 * GET /api/local-tabs/import/status/:jobId
 * Get import job status
 */
router.get('/import/status/:jobId', authenticateToken, async (req, res) => {
  try {
    const { jobId } = req.params
    const status = await getImportJobStatus(jobId)
    
    if (!status) {
      return res.status(404).json({ error: 'Import job not found' })
    }
    
    res.json(status)
  } catch (error) {
    logger.error('Error fetching import job status', { jobId: req.params.jobId, error })
    res.status(500).json({ error: 'Failed to fetch job status' })
  }
})

/**
 * GET /api/local-tabs/import/jobs
 * Get recent import jobs
 */
router.get('/import/jobs', authenticateToken, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit as string) || 20
    const jobs = await getImportJobs(limit)
    
    res.json({ jobs })
  } catch (error) {
    logger.error('Error fetching import jobs', { error })
    res.status(500).json({ error: 'Failed to fetch import jobs' })
  }
})

/**
 * POST /api/local-tabs/reimport/:s3Key
 * Reimport a single file (admin only)
 */
router.post('/reimport', authenticateToken, async (req, res) => {
  try {
    // TODO: Add admin role check
    const { s3Key } = req.body
    
    if (!s3Key) {
      return res.status(400).json({ error: 'S3 key is required' })
    }
    
    await TabImportService.reimportFile(s3Key)
    
    res.json({ message: 'File reimported successfully' })
  } catch (error) {
    logger.error('Error reimporting file', { s3Key: req.body.s3Key, error })
    res.status(500).json({ error: 'Failed to reimport file' })
  }
})

export { router as localTabsRouter }