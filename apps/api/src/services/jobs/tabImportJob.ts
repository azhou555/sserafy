import { Job, Worker, Queue } from 'bullmq'
import { TabImportService, ImportStats } from '../tabImportService.js'
import logger from '../../utils/logger.js'
import Redis from 'ioredis'

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
})

export interface TabImportJobData {
  sourcePrefix: string
  batchSize: number
  requestId?: string
}

export interface TabImportJobResult extends ImportStats {
  requestId?: string
}

// Queue for tab import jobs
export const tabImportQueue = new Queue<TabImportJobData, TabImportJobResult>('tab-import', {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: 10, // Keep last 10 completed jobs
    removeOnFail: 50,     // Keep last 50 failed jobs
    attempts: 2,          // Retry once on failure
    backoff: {
      type: 'exponential',
      delay: 30000, // 30 second backoff
    },
  },
})

// Worker to process tab import jobs
export const tabImportWorker = new Worker<TabImportJobData, TabImportJobResult>(
  'tab-import',
  async (job: Job<TabImportJobData>) => {
    const { sourcePrefix, batchSize, requestId } = job.data

    logger.info('Starting tab import job', { 
      jobId: job.id, 
      requestId,
      sourcePrefix, 
      batchSize 
    })

    try {
      // Update job progress
      await job.updateProgress(10)

      // Run the import
      const stats = await TabImportService.importFromS3(sourcePrefix, batchSize)

      // Update final progress
      await job.updateProgress(100)

      logger.info('Tab import job completed', { 
        jobId: job.id,
        requestId,
        stats 
      })

      return {
        ...stats,
        requestId
      }

    } catch (error) {
      logger.error('Tab import job failed', { 
        jobId: job.id, 
        requestId,
        error 
      })
      throw error
    }
  },
  {
    connection: redis,
    concurrency: 1, // Only allow one import job at a time
  }
)

// Job event handlers
tabImportWorker.on('completed', (job: Job<TabImportJobData, TabImportJobResult>) => {
  logger.info('Tab import job completed', { 
    jobId: job.id,
    duration: Date.now() - job.timestamp,
    result: job.returnvalue
  })
})

tabImportWorker.on('failed', (job: Job<TabImportJobData> | undefined, error: Error) => {
  logger.error('Tab import job failed', { 
    jobId: job?.id,
    error: error.message,
    stack: error.stack
  })
})

tabImportWorker.on('progress', (job: Job<TabImportJobData>, progress: number) => {
  logger.debug('Tab import job progress', { 
    jobId: job.id,
    progress: `${progress}%`
  })
})

/**
 * Queue a tab import job
 */
export async function queueTabImport(
  sourcePrefix: string = 'tabs/import/',
  batchSize: number = 100,
  requestId?: string
): Promise<Job<TabImportJobData, TabImportJobResult>> {
  logger.info('Queueing tab import job', { sourcePrefix, batchSize, requestId })

  const job = await tabImportQueue.add(
    'import-tabs',
    { sourcePrefix, batchSize, requestId },
    {
      jobId: `import-${Date.now()}`, // Unique job ID
      delay: 1000, // 1 second delay to allow for immediate feedback
    }
  )

  logger.info('Tab import job queued', { jobId: job.id })
  return job
}

/**
 * Get import job status
 */
export async function getImportJobStatus(jobId: string): Promise<{
  id: string
  state: string
  progress: number
  result?: TabImportJobResult
  failedReason?: string
  timestamp: number
} | null> {
  const job = await tabImportQueue.getJob(jobId)
  
  if (!job) {
    return null
  }

  return {
    id: job.id!,
    state: await job.getState(),
    progress: job.progress || 0,
    result: job.returnvalue,
    failedReason: job.failedReason,
    timestamp: job.timestamp
  }
}

/**
 * Get all import jobs (recent)
 */
export async function getImportJobs(limit: number = 20): Promise<Array<{
  id: string
  state: string
  progress: number
  data: TabImportJobData
  result?: TabImportJobResult
  timestamp: number
}>> {
  const [completed, failed, active, waiting] = await Promise.all([
    tabImportQueue.getJobs(['completed'], 0, Math.floor(limit / 2)),
    tabImportQueue.getJobs(['failed'], 0, Math.floor(limit / 4)),
    tabImportQueue.getJobs(['active'], 0, Math.floor(limit / 4)),
    tabImportQueue.getJobs(['waiting'], 0, Math.floor(limit / 4)),
  ])

  const allJobs = [...completed, ...failed, ...active, ...waiting]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, limit)

  return Promise.all(allJobs.map(async (job) => ({
    id: job.id!,
    state: await job.getState(),
    progress: job.progress || 0,
    data: job.data,
    result: job.returnvalue,
    timestamp: job.timestamp
  })))
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down tab import worker')
  await tabImportWorker.close()
  await redis.disconnect()
})