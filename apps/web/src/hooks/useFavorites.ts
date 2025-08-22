import { useState, useCallback, useEffect } from 'react'
import { tabService, FavoriteTab, AddFavoriteRequest } from '../services/tabService'

interface UseFavoritesResult {
  favorites: FavoriteTab[]
  loading: boolean
  error: string | null
  addFavorite: (favoriteData: AddFavoriteRequest) => Promise<boolean>
  removeFavorite: (favoriteId: string) => Promise<boolean>
  isFavorite: (externalId: string, provider: string) => boolean
  refreshFavorites: () => Promise<void>
}

export function useFavorites(): UseFavoritesResult {
  const [favorites, setFavorites] = useState<FavoriteTab[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshFavorites = useCallback(async () => {
    setLoading(true)
    setError(null)
    
    try {
      const response = await tabService.getFavorites()
      setFavorites(response.data)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load favorites'
      setError(message)
      console.error('Failed to refresh favorites:', error)
    } finally {
      setLoading(false)
    }
  }, [])

  const addFavorite = useCallback(async (favoriteData: AddFavoriteRequest): Promise<boolean> => {
    try {
      const response = await tabService.addFavorite(favoriteData)
      setFavorites(prev => [response.data, ...prev])
      setError(null)
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add favorite'
      setError(message)
      console.error('Failed to add favorite:', error)
      return false
    }
  }, [])

  const removeFavorite = useCallback(async (favoriteId: string): Promise<boolean> => {
    try {
      await tabService.removeFavorite(favoriteId)
      setFavorites(prev => prev.filter(fav => fav.id !== favoriteId))
      setError(null)
      return true
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to remove favorite'
      setError(message)
      console.error('Failed to remove favorite:', error)
      return false
    }
  }, [])

  const isFavorite = useCallback((externalId: string, provider: string): boolean => {
    return favorites.some(fav => fav.externalId === externalId && fav.provider === provider)
  }, [favorites])

  // Load favorites on mount
  useEffect(() => {
    refreshFavorites()
  }, [refreshFavorites])

  return {
    favorites,
    loading,
    error,
    addFavorite,
    removeFavorite,
    isFavorite,
    refreshFavorites
  }
}