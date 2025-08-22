import { tokenStorage } from '../utils/tokenStorage'

const API_BASE = import.meta.env.VITE_API_URL || 'https://localhost:3001'

export interface TabResult {
  id: string
  title: string
  artist: string
  difficulty?: number
  tabType: string
  previewUrl?: string
  sourceUrl: string
  provider: string
}

export interface TabDetail extends TabResult {
  content?: string
  notation?: string
  tuning?: string
  capo?: number
}

export interface TabSearchParams {
  query: string
  artist?: string
  tabType?: 'tab' | 'chords' | 'bass' | 'drums' | 'ukulele'
  difficulty?: number
  page?: number
  limit?: number
  provider?: 'ultimate-guitar' | 'songsterr'
}

export interface TabSearchResponse {
  data: TabResult[]
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  }
  cached?: boolean
}

export interface TabDetailResponse {
  data: TabDetail
  cached?: boolean
}

export interface FavoriteTab {
  id: string
  externalId: string
  provider: string
  title: string
  artist: string
  difficulty?: number
  tabType: string
  previewUrl?: string
  sourceUrl: string
  createdAt: string
}

export interface FavoritesResponse {
  data: FavoriteTab[]
}

export interface AddFavoriteRequest {
  externalId: string
  provider: 'ultimate-guitar' | 'songsterr'
  title: string
  artist: string
  difficulty?: number
  tabType: 'tab' | 'chords' | 'bass' | 'drums' | 'ukulele'
  previewUrl?: string
  sourceUrl: string
}

class TabService {
  private async makeRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const token = tokenStorage.getAccessToken()
    
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.error || `Request failed: ${response.status}`)
    }

    return response.json()
  }

  async searchTabs(params: TabSearchParams): Promise<TabSearchResponse> {
    return this.makeRequest<TabSearchResponse>('/tabs/search', {
      method: 'POST',
      body: JSON.stringify({
        query: params.query,
        artist: params.artist,
        tabType: params.tabType,
        difficulty: params.difficulty,
        page: params.page || 1,
        limit: params.limit || 20,
        provider: params.provider
      })
    })
  }

  async getTabDetail(id: string, provider: string): Promise<TabDetailResponse> {
    return this.makeRequest<TabDetailResponse>(`/tabs/${id}/detail`, {
      method: 'POST',
      body: JSON.stringify({ provider })
    })
  }

  async getFavorites(): Promise<FavoritesResponse> {
    return this.makeRequest<FavoritesResponse>('/tabs/favorites')
  }

  async addFavorite(favoriteData: AddFavoriteRequest): Promise<{ message: string; data: FavoriteTab }> {
    return this.makeRequest<{ message: string; data: FavoriteTab }>('/tabs/favorites', {
      method: 'POST',
      body: JSON.stringify(favoriteData)
    })
  }

  async removeFavorite(favoriteId: string): Promise<{ message: string }> {
    return this.makeRequest<{ message: string }>(`/tabs/favorites/${favoriteId}`, {
      method: 'DELETE'
    })
  }
}

export const tabService = new TabService()