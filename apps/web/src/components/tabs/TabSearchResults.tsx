import { TabResult } from '../../services/tabService'
import { TabCard } from './TabCard'

interface TabSearchResultsProps {
  results: TabResult[]
  onViewDetail: (id: string, provider: string) => void
  onToggleFavorite: (tab: TabResult) => void
  isFavorite: (externalId: string, provider: string) => boolean
  loading?: boolean
  error?: string | null
  pagination?: {
    page: number
    limit: number
    total: number
    hasMore: boolean
  } | null
  onLoadMore?: () => void
}

export function TabSearchResults({
  results,
  onViewDetail,
  onToggleFavorite,
  isFavorite,
  loading = false,
  error = null,
  pagination = null,
  onLoadMore
}: TabSearchResultsProps) {
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
        <div className="text-red-600 mb-2">
          <svg className="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.12 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <p className="text-red-800 font-medium">Search Error</p>
        <p className="text-red-600 text-sm mt-1">{error}</p>
      </div>
    )
  }

  if (!loading && results.length === 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
        <div className="text-gray-400 mb-4">
          <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l6-3v13M9 9h6" />
          </svg>
        </div>
        <h3 className="text-lg font-medium text-gray-900 mb-2">No tabs found</h3>
        <p className="text-gray-500">
          Try adjusting your search terms or filters to find more results.
        </p>
      </div>
    )
  }

  return (
    <div>
      {/* Results summary */}
      {pagination && results.length > 0 && (
        <div className="mb-4 text-sm text-gray-600">
          Showing {results.length} of {pagination.total} results
        </div>
      )}

      {/* Results grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {results.map((tab) => (
          <TabCard
            key={`${tab.provider}-${tab.id}`}
            tab={tab}
            onViewDetail={onViewDetail}
            onToggleFavorite={onToggleFavorite}
            isFavorite={isFavorite(tab.id, tab.provider)}
            loading={loading}
          />
        ))}
      </div>

      {/* Load more button */}
      {pagination?.hasMore && onLoadMore && (
        <div className="mt-8 text-center">
          <button
            onClick={onLoadMore}
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2 mx-auto"
          >
            {loading && (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Load More Tabs
          </button>
        </div>
      )}

      {/* Loading placeholder */}
      {loading && results.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow-md overflow-hidden animate-pulse">
              <div className="h-32 bg-gray-200" />
              <div className="p-4">
                <div className="h-4 bg-gray-200 rounded mb-2" />
                <div className="h-3 bg-gray-200 rounded w-2/3 mb-3" />
                <div className="flex gap-2 mb-3">
                  <div className="h-5 bg-gray-200 rounded w-12" />
                  <div className="h-5 bg-gray-200 rounded w-16" />
                </div>
                <div className="h-8 bg-gray-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}