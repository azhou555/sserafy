/**
 * Spotify Web API integration for song suggestions and metadata
 */

export interface SpotifyTrack {
  id: string
  name: string
  artists: { name: string; id: string }[]
  album: {
    name: string
    images: { url: string; height: number; width: number }[]
    release_date: string
  }
  duration_ms: number
  preview_url: string | null
  external_urls: {
    spotify: string
  }
  popularity: number
}

export interface SpotifySearchResponse {
  tracks: {
    items: SpotifyTrack[]
    total: number
    limit: number
    offset: number
    next: string | null
    previous: string | null
  }
}

export interface SpotifyArtist {
  id: string
  name: string
  images: { url: string; height: number; width: number }[]
  followers: { total: number }
  genres: string[]
  popularity: number
}

export interface SongSuggestion {
  spotifyTrack: SpotifyTrack
  confidence: number
  matchReason: 'exact_match' | 'artist_match' | 'similar_title' | 'genre_match'
}

class SpotifyService {
  private accessToken: string | null = null
  private tokenExpiry: number = 0
  private readonly clientId: string
  private readonly clientSecret: string

  constructor() {
    this.clientId = import.meta.env.VITE_SPOTIFY_CLIENT_ID || ''
    this.clientSecret = import.meta.env.VITE_SPOTIFY_CLIENT_SECRET || ''
    
    if (!this.clientId) {
      console.warn('Spotify Client ID not configured. Song suggestions will be limited.')
    }
  }

  /**
   * Get access token using Client Credentials flow
   */
  private async getAccessToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken
    }

    if (!this.clientId || !this.clientSecret) {
      throw new Error('Spotify credentials not configured')
    }

    try {
      const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${btoa(`${this.clientId}:${this.clientSecret}`)}`
        },
        body: 'grant_type=client_credentials'
      })

      if (!response.ok) {
        throw new Error(`Spotify auth failed: ${response.status}`)
      }

      const data = await response.json()
      this.accessToken = data.access_token
      this.tokenExpiry = Date.now() + (data.expires_in * 1000) - 60000 // 1 minute buffer
      
      return this.accessToken
    } catch (error) {
      console.error('Failed to get Spotify access token:', error)
      throw new Error('Unable to access Spotify API')
    }
  }

  /**
   * Search for tracks on Spotify
   */
  async searchTracks(query: string, limit: number = 20): Promise<SpotifyTrack[]> {
    try {
      const token = await this.getAccessToken()
      const encodedQuery = encodeURIComponent(query)
      
      const response = await fetch(
        `https://api.spotify.com/v1/search?q=${encodedQuery}&type=track&limit=${limit}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        throw new Error(`Spotify search failed: ${response.status}`)
      }

      const data: SpotifySearchResponse = await response.json()
      return data.tracks.items
    } catch (error) {
      console.error('Spotify search failed:', error)
      return []
    }
  }

  /**
   * Get artist information
   */
  async getArtist(artistId: string): Promise<SpotifyArtist | null> {
    try {
      const token = await this.getAccessToken()
      
      const response = await fetch(
        `https://api.spotify.com/v1/artists/${artistId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        return null
      }

      return await response.json()
    } catch (error) {
      console.error('Failed to get artist info:', error)
      return null
    }
  }

  /**
   * Get song suggestions based on tab data
   */
  async getSongSuggestions(
    title: string, 
    artist: string, 
    genre?: string
  ): Promise<SongSuggestion[]> {
    const suggestions: SongSuggestion[] = []

    try {
      // 1. Exact match search
      const exactQuery = `track:"${title}" artist:"${artist}"`
      const exactMatches = await this.searchTracks(exactQuery, 5)
      
      exactMatches.forEach(track => {
        suggestions.push({
          spotifyTrack: track,
          confidence: 0.95,
          matchReason: 'exact_match'
        })
      })

      // 2. Artist match search
      if (suggestions.length < 10) {
        const artistMatches = await this.searchTracks(`artist:"${artist}"`, 10)
        
        artistMatches.forEach(track => {
          // Avoid duplicates
          if (!suggestions.some(s => s.spotifyTrack.id === track.id)) {
            suggestions.push({
              spotifyTrack: track,
              confidence: 0.7,
              matchReason: 'artist_match'
            })
          }
        })
      }

      // 3. Similar title search
      if (suggestions.length < 15) {
        const titleMatches = await this.searchTracks(`"${title}"`, 10)
        
        titleMatches.forEach(track => {
          if (!suggestions.some(s => s.spotifyTrack.id === track.id)) {
            suggestions.push({
              spotifyTrack: track,
              confidence: 0.6,
              matchReason: 'similar_title'
            })
          }
        })
      }

      // 4. Genre-based suggestions
      if (genre && suggestions.length < 20) {
        const genreMatches = await this.searchTracks(`genre:"${genre}"`, 10)
        
        genreMatches.forEach(track => {
          if (!suggestions.some(s => s.spotifyTrack.id === track.id)) {
            suggestions.push({
              spotifyTrack: track,
              confidence: 0.4,
              matchReason: 'genre_match'
            })
          }
        })
      }

      // Sort by confidence and limit results
      return suggestions
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 20)

    } catch (error) {
      console.error('Failed to get song suggestions:', error)
      return []
    }
  }

  /**
   * Get track audio features (tempo, key, etc.)
   */
  async getTrackFeatures(trackId: string): Promise<{
    tempo: number
    key: number
    mode: number // 0 = minor, 1 = major
    time_signature: number
    energy: number
    danceability: number
  } | null> {
    try {
      const token = await this.getAccessToken()
      
      const response = await fetch(
        `https://api.spotify.com/v1/audio-features/${trackId}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        return null
      }

      return await response.json()
    } catch (error) {
      console.error('Failed to get track features:', error)
      return null
    }
  }

  /**
   * Get recommended tracks based on seed data
   */
  async getRecommendations(options: {
    seedArtists?: string[]
    seedTracks?: string[]
    seedGenres?: string[]
    targetTempo?: number
    targetKey?: number
    limit?: number
  }): Promise<SpotifyTrack[]> {
    try {
      const token = await this.getAccessToken()
      
      const params = new URLSearchParams()
      if (options.seedArtists?.length) params.append('seed_artists', options.seedArtists.slice(0, 2).join(','))
      if (options.seedTracks?.length) params.append('seed_tracks', options.seedTracks.slice(0, 2).join(','))
      if (options.seedGenres?.length) params.append('seed_genres', options.seedGenres.slice(0, 2).join(','))
      if (options.targetTempo) params.append('target_tempo', options.targetTempo.toString())
      if (options.targetKey) params.append('target_key', options.targetKey.toString())
      params.append('limit', (options.limit || 20).toString())

      const response = await fetch(
        `https://api.spotify.com/v1/recommendations?${params.toString()}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        throw new Error(`Recommendations failed: ${response.status}`)
      }

      const data = await response.json()
      return data.tracks || []
    } catch (error) {
      console.error('Failed to get recommendations:', error)
      return []
    }
  }

  /**
   * Check if Spotify service is available
   */
  isAvailable(): boolean {
    return !!(this.clientId && this.clientSecret)
  }

  /**
   * Get authorization URL for user authentication (for future features)
   */
  getAuthUrl(redirectUri: string, scopes: string[] = []): string {
    if (!this.clientId) {
      throw new Error('Spotify Client ID not configured')
    }

    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: scopes.join(' '),
      state: Math.random().toString(36).substring(7)
    })

    return `https://accounts.spotify.com/authorize?${params.toString()}`
  }
}

export const spotifyService = new SpotifyService()
export default spotifyService