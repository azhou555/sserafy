import { S3Client, ListObjectsV2Command, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { prisma } from '../lib/db.js'
import logger from '../utils/logger.js'

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
})

const BUCKET_NAME = process.env.S3_BUCKET_NAME!

export interface AlphaTabMetadata {
  title?: string
  artist?: string
  album?: string
  words?: string
  music?: string
  tempo?: number
  key?: string
  time?: string
  capo?: number
  tuning?: string[]
  tracks?: number
}

export interface ImportStats {
  totalFiles: number
  processed: number
  errors: number
  skipped: number
  duration: number
}

export class TabImportService {
  /**
   * Import all alphatab files from S3 folder structure
   */
  static async importFromS3(
    sourcePrefix: string = 'tabs/import/',
    batchSize: number = 100
  ): Promise<ImportStats> {
    const startTime = Date.now()
    let stats: ImportStats = {
      totalFiles: 0,
      processed: 0,
      errors: 0,
      skipped: 0,
      duration: 0
    }

    logger.info('Starting alphatab import process', { sourcePrefix, batchSize })

    try {
      // List all .tex files in the source prefix
      const texFiles = await this.listTexFiles(sourcePrefix)
      stats.totalFiles = texFiles.length

      logger.info(`Found ${texFiles.length} .tex files to import`)

      // Process files in batches
      for (let i = 0; i < texFiles.length; i += batchSize) {
        const batch = texFiles.slice(i, i + batchSize)
        logger.info(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(texFiles.length / batchSize)}`)

        await Promise.all(batch.map(async (s3Key) => {
          try {
            await this.importSingleFile(s3Key)
            stats.processed++
            
            if (stats.processed % 100 === 0) {
              logger.info(`Processed ${stats.processed}/${stats.totalFiles} files`)
            }
          } catch (error) {
            stats.errors++
            logger.error('Error importing file', { s3Key, error })
          }
        }))
      }

      stats.duration = Date.now() - startTime
      logger.info('Import completed', stats)

      return stats

    } catch (error) {
      logger.error('Fatal error during import', { error })
      throw error
    }
  }

  /**
   * List all .tex files in S3 prefix
   */
  private static async listTexFiles(prefix: string): Promise<string[]> {
    const files: string[] = []
    let continuationToken: string | undefined

    do {
      const command = new ListObjectsV2Command({
        Bucket: BUCKET_NAME,
        Prefix: prefix,
        ContinuationToken: continuationToken,
        MaxKeys: 1000
      })

      const response = await s3Client.send(command)
      
      if (response.Contents) {
        const texFiles = response.Contents
          .filter(obj => obj.Key && obj.Key.toLowerCase().endsWith('.tex'))
          .map(obj => obj.Key!)
        
        files.push(...texFiles)
      }

      continuationToken = response.NextContinuationToken
    } while (continuationToken)

    return files
  }

  /**
   * Import a single alphatab file
   */
  private static async importSingleFile(s3Key: string): Promise<void> {
    // Check if already imported
    const existing = await prisma.localTab.findUnique({
      where: { s3Key }
    })

    if (existing) {
      logger.debug('File already imported, skipping', { s3Key })
      return
    }

    // Get file content and metadata
    const content = await this.getFileContent(s3Key)
    const fileSize = Buffer.from(content, 'utf-8').length
    
    // Parse metadata from content and path
    const metadata = this.parseAlphaTabContent(content)
    const pathMetadata = this.parsePathMetadata(s3Key)
    
    // Merge metadata with path fallbacks
    const finalMetadata = {
      title: metadata.title || pathMetadata.title || 'Untitled',
      artist: metadata.artist || pathMetadata.artist || 'Unknown Artist',
      genre: pathMetadata.genre,
      tempo: metadata.tempo,
      keySignature: metadata.key,
      timeSignature: metadata.time,
      tuning: metadata.tuning?.join(' '),
      tracks: metadata.tracks || 1,
      difficulty: this.estimateDifficulty(content),
      measures: this.countMeasures(content),
      duration: this.estimateDuration(content, metadata.tempo)
    }

    // Generate public S3 URL
    const s3Url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${s3Key}`

    // Create database record
    await prisma.localTab.create({
      data: {
        title: finalMetadata.title,
        artist: finalMetadata.artist,
        genre: finalMetadata.genre,
        s3Key,
        s3Url,
        difficulty: finalMetadata.difficulty,
        tuning: finalMetadata.tuning,
        tempo: finalMetadata.tempo,
        keySignature: finalMetadata.keySignature,
        timeSignature: finalMetadata.timeSignature,
        tracks: finalMetadata.tracks,
        measures: finalMetadata.measures,
        duration: finalMetadata.duration,
        fileSize,
        searchVector: this.createSearchVector(finalMetadata.title, finalMetadata.artist, finalMetadata.genre)
      }
    })

    logger.debug('Imported file', { s3Key, title: finalMetadata.title, artist: finalMetadata.artist })
  }

  /**
   * Get file content from S3
   */
  private static async getFileContent(s3Key: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: s3Key
    })

    const response = await s3Client.send(command)
    
    if (!response.Body) {
      throw new Error(`No content found for ${s3Key}`)
    }

    const body = await response.Body.transformToString()
    return body
  }

  /**
   * Parse alphatab content for metadata
   */
  private static parseAlphaTabContent(content: string): AlphaTabMetadata {
    const metadata: AlphaTabMetadata = {}

    // Extract title
    const titleMatch = content.match(/\\title\s*"([^"]+)"/)
    if (titleMatch) metadata.title = titleMatch[1].trim()

    // Extract artist
    const artistMatch = content.match(/\\artist\s*"([^"]+)"/)
    if (artistMatch) metadata.artist = artistMatch[1].trim()

    // Extract album
    const albumMatch = content.match(/\\album\s*"([^"]+)"/)
    if (albumMatch) metadata.album = albumMatch[1].trim()

    // Extract tempo
    const tempoMatch = content.match(/\\tempo\s+(\d+)/)
    if (tempoMatch) metadata.tempo = parseInt(tempoMatch[1])

    // Extract key signature
    const keyMatch = content.match(/\\key\s+([A-G][#b]?\s*(?:major|minor|m)?)/)
    if (keyMatch) metadata.key = keyMatch[1].trim()

    // Extract time signature
    const timeMatch = content.match(/\\time\s+(\d+\/\d+)/)
    if (timeMatch) metadata.time = timeMatch[1]

    // Extract capo
    const capoMatch = content.match(/\\capo\s+(\d+)/)
    if (capoMatch) metadata.capo = parseInt(capoMatch[1])

    // Extract tuning
    const tuningMatch = content.match(/\\tuning\s+(.+)/)
    if (tuningMatch) {
      metadata.tuning = tuningMatch[1].split(/\s+/).filter(t => t.length > 0)
    }

    // Count tracks by looking for track definitions
    const trackMatches = content.match(/\\track\s+/g)
    if (trackMatches) metadata.tracks = trackMatches.length

    return metadata
  }

  /**
   * Parse metadata from S3 path structure
   */
  private static parsePathMetadata(s3Key: string): { title?: string, artist?: string, genre?: string } {
    const pathParts = s3Key.split('/')
    const fileName = pathParts[pathParts.length - 1]
    
    // Extract artist from folder structure (e.g., "tabs/import/Artist Name/song.tex")
    let folderArtist: string | undefined
    if (pathParts.length >= 3) {
      folderArtist = pathParts[pathParts.length - 2]
        .replace(/[_-]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase()) // Title case
    }

    // Extract title from filename
    const fileNameWithoutExt = fileName.replace(/\.tex$/i, '')
    let title: string | undefined
    let artist: string | undefined

    // Try to parse "Artist - Title" format in filename
    const artistTitleMatch = fileNameWithoutExt.match(/^(.+?)\s*-\s*(.+)$/)
    if (artistTitleMatch) {
      artist = artistTitleMatch[1].trim().replace(/[_]/g, ' ')
      title = artistTitleMatch[2].trim().replace(/[_]/g, ' ')
    } else {
      // Use folder name as artist and filename as title
      artist = folderArtist
      title = fileNameWithoutExt.replace(/[_-]/g, ' ')
    }

    // If we have both folder artist and filename artist, prefer filename artist
    // But keep folder artist as fallback
    if (!artist && folderArtist) {
      artist = folderArtist
    }

    // Try to infer genre from artist name (basic heuristics)
    const genre = this.inferGenreFromArtist(artist || '')

    return { title, artist, genre }
  }

  /**
   * Basic genre inference from artist name (can be expanded)
   */
  private static inferGenreFromArtist(artist: string): string | undefined {
    const artistLower = artist.toLowerCase()
    
    // Basic genre detection based on common patterns
    // This is a simple implementation - could be much more sophisticated
    const genreKeywords = {
      'metal': ['metallica', 'iron maiden', 'black sabbath', 'megadeth', 'slayer'],
      'rock': ['led zeppelin', 'the beatles', 'rolling stones', 'pink floyd', 'queen'],
      'blues': ['bb king', 'muddy waters', 'robert johnson', 'eric clapton'],
      'country': ['johnny cash', 'willie nelson', 'hank williams', 'dolly parton'],
      'punk': ['ramones', 'sex pistols', 'the clash', 'dead kennedys'],
      'alternative': ['nirvana', 'radiohead', 'pearl jam', 'soundgarden'],
      'classical': ['bach', 'mozart', 'beethoven', 'chopin'],
      'jazz': ['miles davis', 'john coltrane', 'duke ellington']
    }

    for (const [genre, keywords] of Object.entries(genreKeywords)) {
      if (keywords.some(keyword => artistLower.includes(keyword))) {
        return genre.charAt(0).toUpperCase() + genre.slice(1)
      }
    }

    // Default to 'Guitar' if no specific genre detected
    return 'Guitar'
  }

  /**
   * Estimate difficulty based on tab complexity
   */
  private static estimateDifficulty(content: string): number {
    let complexity = 1

    // Basic heuristics for difficulty estimation
    
    // Check for advanced techniques
    if (content.includes('h') || content.includes('p')) complexity += 0.5 // Hammer-ons/pull-offs
    if (content.includes('b') || content.includes('^')) complexity += 0.5 // Bends
    if (content.includes('~')) complexity += 0.3 // Vibrato
    if (content.includes('/') || content.includes('\\')) complexity += 0.4 // Slides
    if (content.includes('t')) complexity += 0.7 // Tapping
    
    // Check fret positions (higher frets = more difficult)
    const fretMatches = content.match(/\d+/g)
    if (fretMatches) {
      const maxFret = Math.max(...fretMatches.map(f => parseInt(f)).filter(f => f <= 24))
      if (maxFret > 12) complexity += 0.5
      if (maxFret > 15) complexity += 0.5
    }

    // Check for chord complexity
    const chordMatches = content.match(/\([^\)]+\)/g)
    if (chordMatches && chordMatches.length > 10) {
      complexity += 0.3
    }

    return Math.min(5, Math.round(complexity))
  }

  /**
   * Count measures in the tab
   */
  private static countMeasures(content: string): number {
    // Count measure separators (|)
    const measureMatches = content.match(/\|/g)
    return measureMatches ? measureMatches.length : 1
  }

  /**
   * Estimate duration based on measures and tempo
   */
  private static estimateDuration(content: string, tempo?: number): number | undefined {
    if (!tempo) return undefined

    const measures = this.countMeasures(content)
    const beatsPerMeasure = 4 // Assume 4/4 time
    const totalBeats = measures * beatsPerMeasure
    const durationSeconds = (totalBeats / tempo) * 60

    return Math.round(durationSeconds)
  }

  /**
   * Create search vector for full-text search
   */
  private static createSearchVector(title: string, artist: string, genre?: string): string {
    const parts = [title, artist]
    if (genre) parts.push(genre)
    return parts.join(' ').toLowerCase()
  }

  /**
   * Re-import a single file (for updates)
   */
  static async reimportFile(s3Key: string): Promise<void> {
    // Delete existing record
    await prisma.localTab.deleteMany({
      where: { s3Key }
    })

    // Import fresh
    await this.importSingleFile(s3Key)
    logger.info('File reimported', { s3Key })
  }

  /**
   * Get import statistics
   */
  static async getImportStats(): Promise<{
    totalTabs: number
    genres: { genre: string, count: number }[]
    averageDifficulty: number
    totalDuration: number
  }> {
    const totalTabs = await prisma.localTab.count()
    
    const genres = await prisma.localTab.groupBy({
      by: ['genre'],
      _count: true,
      orderBy: {
        _count: {
          genre: 'desc'
        }
      },
      take: 20
    })

    const avgDifficulty = await prisma.localTab.aggregate({
      _avg: {
        difficulty: true
      }
    })

    const totalDuration = await prisma.localTab.aggregate({
      _sum: {
        duration: true
      }
    })

    return {
      totalTabs,
      genres: genres.map(g => ({ genre: g.genre || 'Unknown', count: g._count })),
      averageDifficulty: Math.round((avgDifficulty._avg.difficulty || 0) * 10) / 10,
      totalDuration: totalDuration._sum.duration || 0
    }
  }
}