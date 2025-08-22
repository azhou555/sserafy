#!/usr/bin/env node
/**
 * CLI script to import alphatab files from S3
 * Usage: 
 *   pnpm run import-tabs [prefix] [batchSize]
 *   pnpm run import-tabs tabs/import/ 50
 */

import { TabImportService } from '../services/tabImportService.js'
import { logger } from '../utils/logger.js'

async function main() {
  const args = process.argv.slice(2)
  const prefix = args[0] || 'tabs/import/'
  const batchSize = parseInt(args[1]) || 100

  logger.info('Starting alphatab import', { prefix, batchSize })

  try {
    const stats = await TabImportService.importFromS3(prefix, batchSize)
    
    console.log('\n=== Import Complete ===')
    console.log(`Total files: ${stats.totalFiles}`)
    console.log(`Processed: ${stats.processed}`)
    console.log(`Errors: ${stats.errors}`)
    console.log(`Skipped: ${stats.skipped}`)
    console.log(`Duration: ${(stats.duration / 1000).toFixed(2)}s`)
    console.log(`Success rate: ${((stats.processed / stats.totalFiles) * 100).toFixed(1)}%`)

    // Show current database stats
    console.log('\n=== Database Stats ===')
    const dbStats = await TabImportService.getImportStats()
    console.log(`Total tabs in DB: ${dbStats.totalTabs}`)
    console.log(`Average difficulty: ${dbStats.averageDifficulty}/5`)
    console.log(`Total duration: ${Math.round(dbStats.totalDuration / 60)} minutes`)
    
    console.log('\n=== Top Genres ===')
    dbStats.genres.slice(0, 10).forEach(genre => {
      console.log(`  ${genre.genre}: ${genre.count} tabs`)
    })

    process.exit(0)

  } catch (error) {
    logger.error('Import failed', { error })
    console.error('Import failed:', error)
    process.exit(1)
  }
}

// Handle CLI execution
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error)
}

export { main }