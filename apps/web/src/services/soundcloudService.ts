/**
 * SoundCloud API integration for user-generated guitar covers and performances
 */

export interface SoundCloudTrack {
  id: number
  title: string
  description: string
  user: {
    id: number
    username: string
    avatar_url: string
    permalink_url: string
  }
  permalink_url: string
  stream_url: string
  download_url: string | null
  duration: number
  created_at: string
  genre: string | null
  tag_list: string
  waveform_url: string
  artwork_url: string | null
  playback_count: number
  favoritings_count: number
  comment_count: number
  reposts_count: number
}

export interface SoundCloudSearchResponse {
  collection: SoundCloudTrack[]
  next_href: string | null
  total_results: number
}

export interface CoverTrack {
  soundcloudTrack: SoundCloudTrack
  relevanceScore: number
  coverType: 'acoustic' | 'electric' | 'fingerstyle' | 'cover' | 'tutorial' | 'backing'
  difficulty?: 'beginner' | 'intermediate' | 'advanced'
  tags: string[]
}

class SoundCloudService {
  private readonly clientId: string
  private readonly baseUrl = 'https://api.soundcloud.com'

  constructor() {
    this.clientId = import.meta.env.VITE_SOUNDCLOUD_CLIENT_ID || ''
    
    if (!this.clientId) {
      console.warn('SoundCloud Client ID not configured. Audio covers will be limited.')
    }
  }

  /**
   * Search for tracks on SoundCloud
   */
  async searchTracks(
    query: string,
    options: {
      limit?: number
      offset?: number
      genres?: string[]
      duration?: 'short' | 'medium' | 'long'
    } = {}
  ): Promise<SoundCloudTrack[]> {
    if (!this.clientId) {
      console.warn('SoundCloud not configured')
      return []
    }

    try {
      const params = new URLSearchParams({
        q: query,
        client_id: this.clientId,
        limit: (options.limit || 50).toString(),
        offset: (options.offset || 0).toString(),
        linked_partitioning: '1'
      })

      // Add duration filter
      if (options.duration) {
        const durationFilter = {
          'short': '[TO 120000]',      // Up to 2 minutes
          'medium': '[120000 TO 600000]', // 2-10 minutes  
          'long': '[600000 TO *]'      // 10+ minutes
        }
        params.append('duration', durationFilter[options.duration])
      }

      const response = await fetch(`${this.baseUrl}/tracks?${params.toString()}`)
      
      if (!response.ok) {
        throw new Error(`SoundCloud search failed: ${response.status}`)
      }

      const data: SoundCloudSearchResponse = await response.json()
      return data.collection || []
    } catch (error) {
      console.error('SoundCloud search failed:', error)
      return []
    }
  }

  /**
   * Find guitar covers and performances for a specific song
   */
  async findGuitarCovers(
    title: string,
    artist: string,
    options: {
      includeAcoustic?: boolean
      includeElectric?: boolean
      includeTutorials?: boolean
      includeBacking?: boolean
      maxResults?: number
    } = {}
  ): Promise<CoverTrack[]> {
    const {
      includeAcoustic = true,
      includeElectric = true,
      includeTutorials = true,
      includeBacking = true,
      maxResults = 20
    } = options

    const coverTracks: CoverTrack[] = []

    try {
      // Build search queries for different types of covers
      const searchQueries: Array<{ query: string; type: CoverTrack['coverType'] }> = []

      if (includeAcoustic) {
        searchQueries.push({
          query: `"${title}" "${artist}" acoustic guitar cover`,
          type: 'acoustic'
        })
      }

      if (includeElectric) {
        searchQueries.push({
          query: `"${title}" "${artist}" electric guitar cover`,
          type: 'electric'
        })
      }

      if (includeTutorials) {
        searchQueries.push({
          query: `"${title}" "${artist}" guitar tutorial lesson`,
          type: 'tutorial'
        })
      }

      if (includeBacking) {
        searchQueries.push({
          query: `"${title}" "${artist}" backing track guitar`,
          type: 'backing'
        })
      }

      // Additional searches for fingerstyle and general covers
      searchQueries.push(
        {
          query: `"${title}" "${artist}" fingerstyle guitar`,
          type: 'fingerstyle'
        },
        {
          query: `"${title}" "${artist}" guitar cover`,
          type: 'cover'
        }
      )

      // Execute searches
      for (const { query, type } of searchQueries) {
        const tracks = await this.searchTracks(query, { 
          limit: Math.ceil(maxResults / searchQueries.length),
          genres: ['Rock', 'Pop', 'Alternative', 'Indie', 'Metal', 'Country', 'Blues']
        })

        tracks.forEach(track => {
          // Avoid duplicates
          if (!coverTracks.some(ct => ct.soundcloudTrack.id === track.id)) {
            const coverTrack = this.analyzeCoverTrack(track, type, title, artist)
            if (coverTrack.relevanceScore > 0.3) { // Filter low-relevance results
              coverTracks.push(coverTrack)
            }
          }
        })
      }

      // Sort by relevance and limit results
      return coverTracks
        .sort((a, b) => b.relevanceScore - a.relevanceScore)
        .slice(0, maxResults)

    } catch (error) {
      console.error('Failed to find guitar covers:', error)
      return []
    }
  }

  /**
   * Analyze track to determine cover type and relevance
   */
  private analyzeCoverTrack(
    track: SoundCloudTrack,
    searchType: CoverTrack['coverType'],
    originalTitle: string,
    originalArtist: string
  ): CoverTrack {
    const title = track.title.toLowerCase()
    const description = track.description?.toLowerCase() || ''
    const tags = track.tag_list.toLowerCase().split(' ')
    
    let relevanceScore = 0.5 // Base score
    
    // Title matching
    if (title.includes(originalTitle.toLowerCase())) relevanceScore += 0.3
    if (title.includes(originalArtist.toLowerCase())) relevanceScore += 0.2
    
    // Guitar-specific keywords
    const guitarKeywords = ['guitar', 'acoustic', 'electric', 'fingerstyle', 'cover', 'tab', 'lesson']
    const foundKeywords = guitarKeywords.filter(keyword => 
      title.includes(keyword) || description.includes(keyword) || tags.includes(keyword)
    )
    relevanceScore += foundKeywords.length * 0.05
    
    // Quality indicators
    if (track.playback_count > 1000) relevanceScore += 0.1
    if (track.favoritings_count > 100) relevanceScore += 0.1
    if (track.duration > 30000 && track.duration < 600000) relevanceScore += 0.1 // 30sec - 10min
    
    // Determine difficulty based on description and tags
    let difficulty: CoverTrack['difficulty'] = undefined
    if (description.includes('beginner') || description.includes('easy') || tags.includes('beginner')) {
      difficulty = 'beginner'
    } else if (description.includes('advanced') || description.includes('expert') || tags.includes('advanced')) {
      difficulty = 'advanced'
    } else if (description.includes('intermediate') || tags.includes('intermediate')) {
      difficulty = 'intermediate'
    }

    // Refine cover type based on content analysis
    let coverType = searchType
    if (title.includes('acoustic') || description.includes('acoustic')) {
      coverType = 'acoustic'
    } else if (title.includes('fingerstyle') || description.includes('fingerstyle')) {
      coverType = 'fingerstyle'
    } else if (title.includes('tutorial') || title.includes('lesson') || title.includes('how to')) {
      coverType = 'tutorial'
    } else if (title.includes('backing') || title.includes('karaoke')) {
      coverType = 'backing'
    }

    return {
      soundcloudTrack: track,
      relevanceScore: Math.min(relevanceScore, 1.0),
      coverType,
      difficulty,
      tags: tags.filter(tag => tag.length > 2) // Remove very short tags
    }
  }

  /**
   * Get track stream URL (requires additional processing for web playback)
   */
  async getStreamUrl(trackId: number): Promise<string | null> {
    if (!this.clientId) return null

    try {
      const response = await fetch(
        `${this.baseUrl}/tracks/${trackId}/stream?client_id=${this.clientId}`,
        { method: 'HEAD' }
      )
      
      return response.url || null
    } catch (error) {
      console.error('Failed to get stream URL:', error)
      return null
    }
  }

  /**
   * Get track waveform data for visualization
   */
  async getWaveformData(track: SoundCloudTrack): Promise<number[] | null> {
    if (!track.waveform_url) return null

    try {
      const response = await fetch(track.waveform_url)
      if (!response.ok) return null

      const data = await response.json()
      return data.samples || null
    } catch (error) {
      console.error('Failed to get waveform data:', error)
      return null
    }
  }

  /**
   * Search for guitar tutorials specifically
   */
  async findGuitarTutorials(
    title: string,
    artist: string,
    difficulty?: 'beginner' | 'intermediate' | 'advanced'
  ): Promise<CoverTrack[]> {
    const queries = [
      `"${title}" "${artist}" guitar tutorial`,
      `"${title}" "${artist}" guitar lesson`,
      `"${title}" "${artist}" how to play guitar`,
      `"${title}" "${artist}" guitar tab tutorial`
    ]

    if (difficulty) {
      queries.push(`"${title}" "${artist}" guitar ${difficulty}`)
    }

    const allTracks: CoverTrack[] = []

    for (const query of queries) {
      const tracks = await this.searchTracks(query, { limit: 10 })
      
      tracks.forEach(track => {
        if (!allTracks.some(t => t.soundcloudTrack.id === track.id)) {
          const coverTrack = this.analyzeCoverTrack(track, 'tutorial', title, artist)
          if (coverTrack.relevanceScore > 0.4) {
            allTracks.push(coverTrack)
          }
        }
      })
    }

    return allTracks
      .sort((a, b) => b.relevanceScore - a.relevanceScore)
      .slice(0, 15)
  }

  /**
   * Get popular guitar covers in a specific genre
   */
  async getPopularGuitarCovers(
    genre: string,
    limit: number = 20
  ): Promise<CoverTrack[]> {
    const queries = [
      `guitar cover ${genre}`,
      `acoustic guitar ${genre}`,
      `electric guitar ${genre} cover`
    ]

    const allTracks: CoverTrack[] = []

    for (const query of queries) {
      const tracks = await this.searchTracks(query, { 
        limit: Math.ceil(limit / queries.length),
        genres: [genre]
      })
      
      tracks.forEach(track => {
        if (!allTracks.some(t => t.soundcloudTrack.id === track.id)) {
          const coverTrack = this.analyzeCoverTrack(track, 'cover', '', '')
          allTracks.push(coverTrack)
        }
      })
    }

    return allTracks
      .filter(track => track.soundcloudTrack.playback_count > 500) // Quality filter
      .sort((a, b) => b.soundcloudTrack.playback_count - a.soundcloudTrack.playback_count)
      .slice(0, limit)
  }

  /**
   * Check if SoundCloud service is available
   */
  isAvailable(): boolean {
    return !!this.clientId
  }

  /**
   * Create embeddable player URL
   */
  getEmbedUrl(track: SoundCloudTrack, options: {
    autoPlay?: boolean
    showComments?: boolean
    showUser?: boolean
    showArtwork?: boolean
    visual?: boolean
  } = {}): string {
    const params = new URLSearchParams({
      url: track.permalink_url,
      auto_play: (options.autoPlay || false).toString(),
      show_comments: (options.showComments !== false).toString(),
      show_user: (options.showUser !== false).toString(),
      show_artwork: (options.showArtwork !== false).toString(),
      visual: (options.visual || false).toString()
    })

    return `https://w.soundcloud.com/player/?${params.toString()}`
  }
}

export const soundcloudService = new SoundCloudService()
export default soundcloudService