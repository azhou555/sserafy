import fetch from 'node-fetch'
import { TabSearchRequest } from '../schemas/tabSchemas.js'
import { TabResult, TabDetail } from './tabService.js'

interface ExternalSearchParams extends Omit<TabSearchRequest, 'provider'> {
  provider?: string
}

interface ExternalSearchResponse {
  tabs: TabResult[]
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
}

export class ExternalTabService {
  private static readonly API_CONFIG = {
    'ultimate-guitar': {
      baseUrl: process.env.ULTIMATE_GUITAR_API_URL || 'https://api.ultimate-guitar.com/v1',
      apiKey: process.env.ULTIMATE_GUITAR_API_KEY,
      rateLimit: 100 // requests per minute
    },
    'songsterr': {
      baseUrl: process.env.SONGSTERR_API_URL || 'https://www.songsterr.com/a/ra',
      apiKey: null, // Songsterr API is public, no key required
      rateLimit: 60 // requests per minute
    }
  }

  static async searchTabs(params: ExternalSearchParams): Promise<ExternalSearchResponse> {
    const { provider, query, artist, tabType, difficulty, page = 1, limit = 20 } = params
    console.log(`Searching tabs with params: ${JSON.stringify(params)}`)
    // If no provider specified, search multiple providers and merge results
    if (!provider) {
      return this.searchMultipleProviders(params)
    }
    
    if (provider === 'ultimate-guitar') {
      return this.searchUltimateGuitar(params)
    } else if (provider === 'songsterr') {
      return this.searchSongsterr(params)
    }

    throw new Error(`Unsupported provider: ${provider}`)
  }

  static async getTabDetail(externalId: string, provider: string): Promise<TabDetail | null> {
    if (provider === 'ultimate-guitar') {
      return this.getUltimateGuitarDetail(externalId)
    } else if (provider === 'songsterr') {
      return this.getSongsterrDetail(externalId)
    }

    throw new Error(`Unsupported provider: ${provider}`)
  }

  private static async searchMultipleProviders(params: ExternalSearchParams): Promise<ExternalSearchResponse> {
    // Try Songsterr first since it's a free public API
    console.log('No specific provider requested, trying Songsterr first')
    try {
      const result = await this.searchSongsterr(params)
      if (result.tabs.length > 0) {
        console.log(`Songsterr returned ${result.tabs.length} results`)
        return result
      }
    } catch (error) {
      console.log('Songsterr failed, falling back to mock data:', error)
    }
    
    // Fall back to mock data if Songsterr fails or returns no results
    return this.getMockSearchResults(params)
  }

  private static async searchUltimateGuitar(params: ExternalSearchParams): Promise<ExternalSearchResponse> {
    const config = this.API_CONFIG['ultimate-guitar']
    console.log('Ultimate Guitar API Key configured:', !!config.apiKey)
    if (!config.apiKey) {
      // Fallback to mock data if no API key configured
      console.log('No Ultimate Guitar API key, using mock data')
      return this.getMockSearchResults(params)
    }

    try {
      const searchParams = new URLSearchParams({
        query: params.query,
        ...(params.artist && { artist: params.artist }),
        ...(params.tabType && { type: params.tabType }),
        ...(params.difficulty && { difficulty: params.difficulty.toString() }),
        page: params.page?.toString() || '1',
        limit: params.limit?.toString() || '20'
      })

      const response = await fetch(`${config.baseUrl}/tabs/search?${searchParams}`, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('RATE_LIMIT: Ultimate Guitar API rate limit exceeded')
        }
        throw new Error(`API_ERROR: Ultimate Guitar API error: ${response.status}`)
      }

      const data = await response.json() as any
      
      return {
        tabs: data.results?.map((tab: any) => ({
          id: tab.id.toString(),
          title: tab.title,
          artist: tab.artist,
          difficulty: tab.difficulty,
          tabType: tab.type || 'tab',
          previewUrl: tab.preview_url,
          sourceUrl: tab.url,
          provider: 'ultimate-guitar'
        })) || [],
        pagination: {
          page: params.page || 1,
          limit: params.limit || 20,
          total: data.total || 0,
          hasMore: (data.total || 0) > (params.page || 1) * (params.limit || 20)
        }
      }
    } catch (error) {
      console.error('Ultimate Guitar search error:', error)
      // Fallback to mock data
      return this.getMockSearchResults(params)
    }
  }

  private static async searchSongsterr(params: ExternalSearchParams): Promise<ExternalSearchResponse> {
    const config = this.API_CONFIG['songsterr']
    console.log('Songsterr search - using public API')

    try {
      // Use the public Songsterr API endpoint with pattern search
      const searchQuery = params.artist 
        ? `${params.query} ${params.artist}`.trim()
        : params.query
        
      const response = await fetch(`${config.baseUrl}/songs.json?pattern=${encodeURIComponent(searchQuery)}`, {
        headers: {
          'Content-Type': 'application/json'
        },
      })

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('RATE_LIMIT: Songsterr API rate limit exceeded')
        }
        throw new Error(`API_ERROR: Songsterr API error: ${response.status}`)
      }

      const data = await response.json() as any[]
      console.log(`Songsterr API returned ${data.length} results`)
      
      // Apply pagination manually since Songsterr API returns all results
      const startIndex = ((params.page || 1) - 1) * (params.limit || 20)
      const endIndex = startIndex + (params.limit || 20)
      const paginatedData = data.slice(startIndex, endIndex)
      
      return {
        tabs: paginatedData.map((song: any) => ({
          id: song.id.toString(),
          title: song.title,
          artist: song.artist?.name || 'Unknown Artist',
          difficulty: undefined, // Songsterr doesn't provide difficulty
          tabType: 'tab',
          previewUrl: `https://songsterr.com/a/wa/song?id=${song.id}`,
          sourceUrl: `https://songsterr.com/a/wsa/song?id=${song.id}`,
          provider: 'songsterr'
        })),
        pagination: {
          page: params.page || 1,
          limit: params.limit || 20,
          total: data.length,
          hasMore: endIndex < data.length
        }
      }
    } catch (error) {
      console.error('Songsterr search error:', error)
      console.log('Falling back to mock data')
      return this.getMockSearchResults(params)
    }
  }

  private static async getUltimateGuitarDetail(externalId: string): Promise<TabDetail | null> {
    const config = this.API_CONFIG['ultimate-guitar']
    if (!config.apiKey) {
      return this.getMockTabDetail(externalId)
    }

    try {
      const response = await fetch(`${config.baseUrl}/tabs/${externalId}`, {
        headers: {
          'Authorization': `Bearer ${config.apiKey}`,
          'Content-Type': 'application/json'
        },
      })

      if (!response.ok) {
        if (response.status === 404) {
          return null
        }
        if (response.status === 429) {
          throw new Error('RATE_LIMIT: Ultimate Guitar API rate limit exceeded')
        }
        throw new Error(`API_ERROR: Ultimate Guitar API error: ${response.status}`)
      }

      const data = await response.json() as any
      
      return {
        id: data.id.toString(),
        title: data.title,
        artist: data.artist,
        difficulty: data.difficulty,
        tabType: data.type || 'tab',
        previewUrl: data.preview_url,
        sourceUrl: data.url,
        provider: 'ultimate-guitar',
        content: data.content,
        notation: data.notation,
        tuning: data.tuning,
        capo: data.capo
      }
    } catch (error) {
      console.error('Ultimate Guitar detail error:', error)
      return this.getMockTabDetail(externalId)
    }
  }

  private static async getSongsterrDetail(externalId: string): Promise<TabDetail | null> {
    console.log('Songsterr detail - using public API for song ID:', externalId)

    try {
      // Use the public Songsterr API - note that detailed tab content isn't available via API
      // We'll fetch basic song info and construct a detail response
      const response = await fetch(`https://www.songsterr.com/a/ra/songs.json?pattern=&songs=${externalId}`, {
        headers: {
          'Content-Type': 'application/json'
        },
      })

      if (!response.ok) {
        if (response.status === 404) {
          return null
        }
        if (response.status === 429) {
          throw new Error('RATE_LIMIT: Songsterr API rate limit exceeded')
        }
        throw new Error(`API_ERROR: Songsterr API error: ${response.status}`)
      }

      const data = await response.json() as any[]
      const song = data.find((s: any) => s.id.toString() === externalId)
      
      if (!song) {
        return null
      }
      
      return {
        id: song.id.toString(),
        title: song.title,
        artist: song.artist?.name || 'Unknown Artist',
        difficulty: undefined,
        tabType: 'tab',
        previewUrl: `https://songsterr.com/a/wa/song?id=${song.id}`,
        sourceUrl: `https://songsterr.com/a/wsa/song?id=${song.id}`,
        provider: 'songsterr',
        content: 'Tab content available on Songsterr website', // Songsterr doesn't provide raw tab content via API
        notation: undefined,
        tuning: undefined,
        capo: undefined
      }
    } catch (error) {
      console.error('Songsterr detail error:', error)
      return this.getMockTabDetail(externalId)
    }
  }

  // Mock data for development/testing
  private static getMockSearchResults(params: ExternalSearchParams): ExternalSearchResponse {
    console.log('Using mock search results for query:', params.query)
    const mockTabs: TabResult[] = [
      {
        id: '1',
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        tabType: 'chords',
        previewUrl: 'https://example.com/preview1',
        sourceUrl: 'https://example.com/tab1',
        provider: params.provider || 'mock'
      },
      {
        id: '2',
        title: 'Stairway to Heaven',
        artist: 'Led Zeppelin',
        difficulty: 4,
        tabType: 'tab',
        previewUrl: 'https://example.com/preview2',
        sourceUrl: 'https://example.com/tab2',
        provider: params.provider || 'mock'
      },
      {
        id: '3',
        title: 'Smoke on the Water',
        artist: 'Deep Purple',
        difficulty: 1,
        tabType: 'tab',
        previewUrl: 'https://example.com/preview3',
        sourceUrl: 'https://example.com/tab3',
        provider: params.provider || 'mock'
      },
      {
        id: '4',
        title: 'Hello',
        artist: 'Adele',
        difficulty: 2,
        tabType: 'chords',
        previewUrl: 'https://example.com/preview4',
        sourceUrl: 'https://example.com/tab4',
        provider: params.provider || 'mock'
      },
      {
        id: '5',
        title: 'Hello Darkness My Old Friend',
        artist: 'Simon & Garfunkel',
        difficulty: 3,
        tabType: 'tab',
        previewUrl: 'https://example.com/preview5',
        sourceUrl: 'https://example.com/tab5',
        provider: params.provider || 'mock'
      }
    ]

    // Filter mock results based on query
    const filteredTabs = mockTabs.filter(tab => 
      tab.title.toLowerCase().includes(params.query.toLowerCase()) ||
      tab.artist.toLowerCase().includes(params.query.toLowerCase())
    )
    
    console.log(`Mock search: query="${params.query}" returned ${filteredTabs.length} tabs`)
    console.log('Filtered tabs:', filteredTabs.map(t => ({ title: t.title, artist: t.artist })))

    return {
      tabs: filteredTabs,
      pagination: {
        page: params.page || 1,
        limit: params.limit || 20,
        total: filteredTabs.length,
        hasMore: false
      }
    }
  }

  private static getMockTabDetail(externalId: string): TabDetail | null {
    const mockDetails: Record<string, TabDetail> = {
      '1': {
        id: '1',
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        tabType: 'chords',
        previewUrl: 'https://example.com/preview1',
        sourceUrl: 'https://example.com/tab1',
        provider: 'mock',
        content: 'Em7 G D C\nToday is gonna be the day...',
        notation: 'Standard notation available',
        tuning: 'Standard (E A D G B E)',
        capo: 2
      },
      '2': {
        id: '2',
        title: 'Stairway to Heaven',
        artist: 'Led Zeppelin',
        difficulty: 4,
        tabType: 'tab',
        previewUrl: 'https://example.com/preview2',
        sourceUrl: 'https://example.com/tab2',
        provider: 'mock',
        content: 'e|---0---2---3---\nB|---1---3---3---\n...',
        notation: 'Complex fingerpicking pattern',
        tuning: 'Standard (E A D G B E)',
        capo: 0
      }
    }

    return mockDetails[externalId] || null
  }
}