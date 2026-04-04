import { useState, useEffect, useCallback } from 'react'
import type { FavoriteSummary, TabSummary } from '@guitar-world/types'
import { api, ApiError } from '../lib/api'

export function useFavorites() {
  const [favorites, setFavorites] = useState<FavoriteSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.get<{ favorites: FavoriteSummary[] }>('/tabs/favorites')
      setFavorites(data.favorites)
      setError(null)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load favorites')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const save = useCallback(async (tab: TabSummary): Promise<void> => {
    const [provider, providerTabId] = tab.id.split(':')
    await api.post('/tabs/favorites', {
      tabId: tab.id,
      provider,
      providerTabId,
      title: tab.title,
      artist: tab.artist,
      difficulty: tab.difficulty,
      type: tab.type,
    })
    await load()
  }, [load])

  const remove = useCallback(async (favoriteId: string): Promise<void> => {
    await api.delete(`/tabs/favorites/${favoriteId}`)
    setFavorites((f) => f.filter((x) => x.id !== favoriteId))
  }, [])

  const isSaved = useCallback(
    (tabId: string) => favorites.some((f) => f.tabId === tabId),
    [favorites],
  )

  return { favorites, loading, error, save, remove, isSaved, reload: load }
}
