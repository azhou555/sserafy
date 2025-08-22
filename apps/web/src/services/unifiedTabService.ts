import { tabService, TabResult, TabSearchParams } from './tabService'
import { FileService } from './fileService'

export interface UnifiedTabSearchParams extends Omit<TabSearchParams, 'provider'> {
  includeUserFiles?: boolean
  includeLocalTabs?: boolean
  includeExternalTabs?: boolean
  provider?: 'ultimate-guitar' | 'songsterr' | 'local' | 'uploads'
}

export interface UnifiedTabResult extends TabResult {
  fileId?: string // For user uploaded files
  localTabId?: string // For local tabs
  source: 'upload' | 'local' | 'external'
  uploadedAt?: string
  fileType?: string
  originalName?: string
}

export interface UnifiedTabSearchResponse {
  results: UnifiedTabResult[]
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
  cached?: boolean
  sources: {
    uploads: number
    local: number
    external: number
  }
}

class UnifiedTabService {
  
  async searchAllSources(params: UnifiedTabSearchParams): Promise<UnifiedTabSearchResponse> {
    const {
      query,
      artist,
      tabType,
      difficulty,
      page = 1,
      limit = 20,
      includeUserFiles = true,
      includeLocalTabs = true,
      includeExternalTabs = true,
      provider
    } = params

    const allResults: UnifiedTabResult[] = []
    const sources = { uploads: 0, local: 0, external: 0 }

    // If specific provider is requested, only search that source
    if (provider) {
      if (provider === 'uploads' && includeUserFiles) {
        const userResults = await this.searchUserFiles(query, artist, tabType, difficulty)
        allResults.push(...userResults)
        sources.uploads = userResults.length
      } else if (provider === 'local' && includeLocalTabs) {
        const localResults = await this.searchLocalTabs(query, artist, tabType, difficulty)
        allResults.push(...localResults)
        sources.local = localResults.length
      } else if ((provider === 'ultimate-guitar' || provider === 'songsterr') && includeExternalTabs) {
        const externalResults = await this.searchExternalTabs(query, artist, tabType, difficulty, provider)
        allResults.push(...externalResults)
        sources.external = externalResults.length
      }
    } else {
      // Search all enabled sources in parallel
      const promises: Promise<UnifiedTabResult[]>[] = []

      if (includeUserFiles) {
        promises.push(this.searchUserFiles(query, artist, tabType, difficulty))
      }

      if (includeLocalTabs) {
        promises.push(this.searchLocalTabs(query, artist, tabType, difficulty))
      }

      if (includeExternalTabs) {
        promises.push(this.searchExternalTabs(query, artist, tabType, difficulty))
      }

      const results = await Promise.allSettled(promises)
      let sourceIndex = 0

      if (includeUserFiles) {
        const userResults = results[sourceIndex].status === 'fulfilled' ? results[sourceIndex].value : []
        allResults.push(...userResults)
        sources.uploads = userResults.length
        sourceIndex++
      }

      if (includeLocalTabs) {
        const localResults = results[sourceIndex].status === 'fulfilled' ? results[sourceIndex].value : []
        allResults.push(...localResults)
        sources.local = localResults.length
        sourceIndex++
      }

      if (includeExternalTabs) {
        const externalResults = results[sourceIndex].status === 'fulfilled' ? results[sourceIndex].value : []
        allResults.push(...externalResults)
        sources.external = externalResults.length
      }
    }

    // Sort results by relevance (user files first, then local, then external)
    const sortedResults = this.sortByRelevance(allResults, query)

    // Apply pagination
    const startIndex = (page - 1) * limit
    const endIndex = startIndex + limit
    const paginatedResults = sortedResults.slice(startIndex, endIndex)

    return {
      results: paginatedResults,
      pagination: {
        page,
        limit,
        total: sortedResults.length,
        hasMore: endIndex < sortedResults.length
      },
      sources
    }
  }

  private async searchUserFiles(
    query: string, 
    artist?: string, 
    tabType?: string, 
    difficulty?: number
  ): Promise<UnifiedTabResult[]> {
    try {
      const files = await FileService.listFiles()
      
      return files
        .filter(file => {
          // Basic filtering
          const matchesQuery = !query || 
            file.originalName.toLowerCase().includes(query.toLowerCase()) ||
            (file.fileName && file.fileName.toLowerCase().includes(query.toLowerCase()))
          
          const matchesType = !tabType || 
            file.fileType.includes(tabType) ||
            file.originalName.toLowerCase().includes(tabType.toLowerCase())

          return matchesQuery && matchesType
        })
        .map(file => ({
          id: `file-${file.id}`,
          title: this.extractTitleFromFilename(file.originalName),
          artist: artist || 'Your Upload',
          difficulty: difficulty || 2,
          tabType: this.mapFileTypeToTabType(file.fileType),
          sourceUrl: file.downloadUrl,
          provider: 'uploads',
          source: 'upload' as const,
          fileId: file.id,
          uploadedAt: file.createdAt,
          fileType: file.fileType,
          originalName: file.originalName
        }))
    } catch (error) {
      console.error('Error searching user files:', error)
      return []
    }
  }

  private async searchLocalTabs(
    query: string, 
    artist?: string, 
    tabType?: string, 
    difficulty?: number
  ): Promise<UnifiedTabResult[]> {
    try {
      // Use the existing tab service with local provider
      const response = await tabService.searchTabs({
        query,
        artist,
        tabType: tabType as any,
        difficulty,
        provider: undefined, // This will search local tabs via the API
        limit: 50 // Get more local results since they're high quality
      })

      return response.data
        .filter(tab => tab.provider === 'local')
        .map(tab => ({
          ...tab,
          source: 'local' as const,
          localTabId: tab.id
        }))
    } catch (error) {
      console.error('Error searching local tabs:', error)
      return []
    }
  }

  private async searchExternalTabs(
    query: string, 
    artist?: string, 
    tabType?: string, 
    difficulty?: number,
    provider?: 'ultimate-guitar' | 'songsterr'
  ): Promise<UnifiedTabResult[]> {
    try {
      const response = await tabService.searchTabs({
        query,
        artist,
        tabType: tabType as any,
        difficulty,
        provider,
        limit: 30 // Reasonable limit for external sources
      })

      return response.data.map(tab => ({
        ...tab,
        source: 'external' as const
      }))
    } catch (error) {
      console.error('Error searching external tabs:', error)
      return []
    }
  }

  private extractTitleFromFilename(filename: string): string {
    // Remove extension
    const withoutExt = filename.replace(/\.[^/.]+$/, '')
    
    // Try to extract meaningful title
    // Handle patterns like "Artist - Song Title" or "Song Title - Artist"
    if (withoutExt.includes(' - ')) {
      const parts = withoutExt.split(' - ')
      // Assume the longer part is the title
      return parts.reduce((a, b) => a.length > b.length ? a : b).trim()
    }
    
    // Handle underscores and clean up
    return withoutExt
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase())
      .trim()
  }

  private mapFileTypeToTabType(fileType: string): string {
    const typeMap: Record<string, string> = {
      'musicxml': 'tab',
      'gp3': 'tab',
      'gp4': 'tab', 
      'gp5': 'tab',
      'gpx': 'tab',
      'tex': 'tab',
      'tab': 'tab',
      'txt': 'chords'
    }
    
    return typeMap[fileType.toLowerCase()] || 'tab'
  }

  private sortByRelevance(results: UnifiedTabResult[], query: string): UnifiedTabResult[] {
    return results.sort((a, b) => {
      // Priority order: uploads > local > external
      const sourcePriority = { upload: 3, local: 2, external: 1 }
      const aPriority = sourcePriority[a.source]
      const bPriority = sourcePriority[b.source]
      
      if (aPriority !== bPriority) {
        return bPriority - aPriority
      }
      
      // Within same source, sort by relevance to query
      const aRelevance = this.calculateRelevance(a, query)
      const bRelevance = this.calculateRelevance(b, query)
      
      return bRelevance - aRelevance
    })
  }

  private calculateRelevance(tab: UnifiedTabResult, query: string): number {
    if (!query) return 0
    
    const lowerQuery = query.toLowerCase()
    const lowerTitle = tab.title.toLowerCase()
    const lowerArtist = tab.artist.toLowerCase()
    
    let score = 0
    
    // Exact title match
    if (lowerTitle === lowerQuery) score += 100
    
    // Title starts with query
    if (lowerTitle.startsWith(lowerQuery)) score += 50
    
    // Title contains query
    if (lowerTitle.includes(lowerQuery)) score += 25
    
    // Artist starts with query  
    if (lowerArtist.startsWith(lowerQuery)) score += 30
    
    // Artist contains query
    if (lowerArtist.includes(lowerQuery)) score += 15
    
    // Boost for user uploads (more personal relevance)
    if (tab.source === 'upload') score += 10
    
    return score
  }

  async getTabDetail(id: string, provider: string, source: 'upload' | 'local' | 'external'): Promise<any> {
    if (source === 'upload') {
      // Handle user uploaded file
      const fileId = id.replace('file-', '')
      const file = await FileService.getFile(fileId)
      
      return {
        id: `file-${file.id}`,
        title: this.extractTitleFromFilename(file.originalName),
        artist: 'Your Upload',
        difficulty: 2,
        tabType: this.mapFileTypeToTabType(file.fileType),
        sourceUrl: file.downloadUrl,
        provider: 'uploads',
        content: undefined, // Will be loaded by renderer
        notation: file.fileType === 'musicxml' ? 'musicxml' : 'alphatab',
        fileId: file.id
      }
    } else {
      // Use existing tab service for local and external tabs
      const response = await tabService.getTabDetail(id, provider)
      return response.data
    }
  }
}

export const unifiedTabService = new UnifiedTabService()