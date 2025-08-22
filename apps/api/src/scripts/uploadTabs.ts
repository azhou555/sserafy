#!/usr/bin/env node
/**
 * Upload extracted alphatab files to S3 with organized structure
 * Usage: pnpm run upload-tabs /path/to/extracted-tabs
 */

import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { readFileSync, readdirSync, statSync } from 'fs'
import { join, relative, extname } from 'path'
import { logger } from '../utils/logger.js'

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
})

const BUCKET_NAME = process.env.S3_BUCKET_NAME!
const BATCH_SIZE = 10 // Upload 10 files concurrently

interface UploadStats {
  totalFiles: number
  uploaded: number
  errors: number
  skipped: number
  startTime: number
}

/**
 * Recursively find all .tex files in directory
 */
function findTexFiles(dir: string, baseDir: string = dir): Array<{ localPath: string, s3Key: string }> {
  const files: Array<{ localPath: string, s3Key: string }> = []
  
  try {
    const entries = readdirSync(dir)
    
    for (const entry of entries) {
      const fullPath = join(dir, entry)
      const stat = statSync(fullPath)
      
      if (stat.isDirectory()) {
        // Recursively process subdirectories
        files.push(...findTexFiles(fullPath, baseDir))
      } else if (stat.isFile() && ['.tex', '.TEX'].includes(extname(entry))) {
        // Create S3 key preserving folder structure
        const relativePath = relative(baseDir, fullPath)
        const s3Key = `tabs/import/${relativePath.replace(/\\/g, '/')}`
        
        files.push({
          localPath: fullPath,
          s3Key
        })
      }
    }
  } catch (error) {
    logger.error('Error reading directory', { dir, error })
  }
  
  return files
}

/**
 * Upload a single file to S3
 */
async function uploadFile(localPath: string, s3Key: string): Promise<void> {
  try {
    const fileContent = readFileSync(localPath)
    
    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key,
      Body: fileContent,
      ContentType: 'text/plain',
      Metadata: {
        originalPath: localPath,
        uploadedAt: new Date().toISOString()
      }
    })
    
    await s3Client.send(command)
    logger.debug('File uploaded', { localPath, s3Key })
    
  } catch (error) {
    logger.error('Error uploading file', { localPath, s3Key, error })
    throw error
  }
}

/**
 * Upload files in batches
 */
async function uploadBatch(files: Array<{ localPath: string, s3Key: string }>, stats: UploadStats): Promise<void> {
  const promises = files.map(async ({ localPath, s3Key }) => {
    try {
      await uploadFile(localPath, s3Key)
      stats.uploaded++
      
      if (stats.uploaded % 100 === 0) {
        const elapsed = (Date.now() - stats.startTime) / 1000
        const rate = stats.uploaded / elapsed
        const remaining = stats.totalFiles - stats.uploaded
        const eta = remaining / rate
        
        logger.info('Upload progress', {
          uploaded: stats.uploaded,
          total: stats.totalFiles,
          progress: `${((stats.uploaded / stats.totalFiles) * 100).toFixed(1)}%`,
          rate: `${rate.toFixed(1)} files/sec`,
          eta: `${Math.round(eta / 60)} minutes`
        })
      }
      
    } catch (error) {
      stats.errors++
      logger.error('Failed to upload file', { localPath, s3Key, error })
    }
  })
  
  await Promise.all(promises)
}

/**
 * Main upload function
 */
async function uploadTabs(sourcePath: string): Promise<UploadStats> {
  const stats: UploadStats = {
    totalFiles: 0,
    uploaded: 0,
    errors: 0,
    skipped: 0,
    startTime: Date.now()
  }
  
  logger.info('Starting tab upload', { sourcePath })
  
  // Find all .tex files
  logger.info('Scanning for .tex files...')
  const files = findTexFiles(sourcePath)
  stats.totalFiles = files.length
  
  logger.info(`Found ${files.length} .tex files to upload`)
  
  if (files.length === 0) {
    logger.warn('No .tex files found', { sourcePath })
    return stats
  }
  
  // Upload in batches
  for (let i = 0; i < files.length; i += BATCH_SIZE) {
    const batch = files.slice(i, i + BATCH_SIZE)
    await uploadBatch(batch, stats)
  }
  
  const duration = (Date.now() - stats.startTime) / 1000
  const rate = stats.uploaded / duration
  
  logger.info('Upload completed', {
    ...stats,
    duration: `${duration.toFixed(1)}s`,
    rate: `${rate.toFixed(1)} files/sec`
  })
  
  return stats
}

// CLI execution
async function main() {
  const sourcePath = process.argv[2]
  
  if (!sourcePath) {
    console.error('Usage: pnpm run upload-tabs /path/to/extracted-tabs')
    process.exit(1)
  }
  
  try {
    const stats = await uploadTabs(sourcePath)
    
    console.log('\n=== Upload Complete ===')
    console.log(`Total files: ${stats.totalFiles}`)
    console.log(`Uploaded: ${stats.uploaded}`)
    console.log(`Errors: ${stats.errors}`)
    console.log(`Success rate: ${((stats.uploaded / stats.totalFiles) * 100).toFixed(1)}%`)
    
    if (stats.errors > 0) {
      console.log('\nCheck logs for error details')
      process.exit(1)
    }
    
  } catch (error) {
    console.error('Upload failed:', error)
    process.exit(1)
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { uploadTabs }