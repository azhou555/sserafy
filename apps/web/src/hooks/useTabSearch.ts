import { useState, useCallback } from 'react'
import { tabService, TabSearchParams, TabResult, TabDetail } from '../services/tabService'

interface UseTabSearchResult {
  // Search state
  searchResults: TabResult[]
  searchLoading: boolean
  searchError: string | null
  pagination: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  } | null
  
  // Detail state
  tabDetail: TabDetail | null
  detailLoading: boolean
  detailError: string | null
  
  // Actions
  searchTabs: (params: TabSearchParams) => Promise<void>
  loadMoreTabs: () => Promise<void>
  getTabDetail: (id: string, provider: string) => Promise<void>
  clearSearch: () => void
  clearDetail: () => void
}

export function useTabSearch(): UseTabSearchResult {
  // Search state
  const [searchResults, setSearchResults] = useState<TabResult[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [pagination, setPagination] = useState<{
    page: number
    limit: number
    total: number
    hasMore: boolean
  } | null>(null)
  const [lastSearchParams, setLastSearchParams] = useState<TabSearchParams | null>(null)
  
  // Detail state
  const [tabDetail, setTabDetail] = useState<TabDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const searchTabs = useCallback(async (params: TabSearchParams) => {
    setSearchLoading(true)
    setSearchError(null)
    
    try {
      const response = await tabService.searchTabs(params)
      setSearchResults(response.data)
      setPagination(response.pagination)
      setLastSearchParams(params)
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Failed to search tabs')
      setSearchResults([])
      setPagination(null)
    } finally {
      setSearchLoading(false)
    }
  }, [])

  const loadMoreTabs = useCallback(async () => {
    if (!lastSearchParams || !pagination?.hasMore || searchLoading) return
    
    setSearchLoading(true)
    setSearchError(null)
    
    try {
      const nextPageParams = {
        ...lastSearchParams,
        page: pagination.page + 1
      }
      
      const response = await tabService.searchTabs(nextPageParams)
      setSearchResults(prev => [...prev, ...response.data])
      setPagination(response.pagination)
      setLastSearchParams(nextPageParams)
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Failed to load more tabs')
    } finally {
      setSearchLoading(false)
    }
  }, [lastSearchParams, pagination, searchLoading])

  const getTabDetail = useCallback(async (id: string, provider: string) => {
    setDetailLoading(true)
    setDetailError(null)
    
    try {
      const response = await tabService.getTabDetail(id, provider)
      setTabDetail(response.data)
    } catch (error) {
      setDetailError(error instanceof Error ? error.message : 'Failed to get tab details')
      setTabDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const clearSearch = useCallback(() => {
    setSearchResults([])
    setSearchError(null)
    setPagination(null)
    setLastSearchParams(null)
  }, [])

  const clearDetail = useCallback(() => {
    setTabDetail(null)
    setDetailError(null)
  }, [])

  return {
    // Search state
    searchResults,
    searchLoading,
    searchError,
    pagination,
    
    // Detail state
    tabDetail,
    detailLoading,
    detailError,
    
    // Actions
    searchTabs,
    loadMoreTabs,
    getTabDetail,
    clearSearch,
    clearDetail
  }
}