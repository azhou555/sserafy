import { useState, useEffect, useRef, useCallback } from 'react'
import type { TabSearchResult } from '@guitar-world/types'
import { api, ApiError } from '../lib/api'

export interface SearchFilters {
  type?: 'tab' | 'chords' | 'bass' | 'drums'
  difficulty?: 'beginner' | 'intermediate' | 'advanced'
}

export type SearchStatus = 'idle' | 'loading' | 'success' | 'error'

export function useTabSearch() {
  const [query, setQueryState] = useState('')
  const [filters, setFilters] = useState<SearchFilters>({})
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<TabSearchResult | null>(null)
  const [status, setStatus] = useState<SearchStatus>('idle')
  const [error, setError] = useState<string | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const doSearch = useCallback(
    async (q: string, f: SearchFilters, p: number) => {
      setStatus('loading')
      setError(null)
      try {
        const params = new URLSearchParams({ q, page: String(p), pageSize: '20' })
        if (f.type) params.set('type', f.type)
        if (f.difficulty) params.set('difficulty', f.difficulty)
        const data = await api.get<TabSearchResult>(`/tabs/search?${params}`)
        setResult(data)
        setStatus('success')
      } catch (err) {
        setStatus('error')
        setError(err instanceof ApiError ? err.message : 'Failed to load tabs')
        setResult(null)
      }
    },
    [],
  )

  // Debounce on query changes; immediate on filter/page changes
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(query, filters, page), 400)
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [query, filters, page, doSearch])

  const setQuery = useCallback((q: string) => {
    setQueryState(q)
    setPage(1)
  }, [])

  const setFilter = useCallback(<K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }))
    setPage(1)
  }, [])

  const clearFilter = useCallback((key: keyof SearchFilters) => {
    setFilters((f) => {
      const next = { ...f }
      delete next[key]
      return next
    })
    setPage(1)
  }, [])

  const nextPage = useCallback(() => setPage((p) => p + 1), [])
  const prevPage = useCallback(() => setPage((p) => Math.max(1, p - 1)), [])

  return {
    query,
    filters,
    page,
    result,
    status,
    error,
    setQuery,
    setFilter,
    clearFilter,
    nextPage,
    prevPage,
  }
}
