import { useTabSearch } from '../hooks/useTabSearch'
import { useFavorites } from '../hooks/useFavorites'
import { TabCard } from '../components/TabCard'
import { TabFilters } from '../components/TabFilters'
import { Pagination } from '../components/Pagination'
import type { TabSummary } from '@guitar-world/types'

export function TabLibraryPage() {
  const { query, filters, page, result, status, error, setQuery, setFilter, clearFilter, nextPage, prevPage } =
    useTabSearch()
  const { isSaved, save } = useFavorites()

  const handleSave = async (tab: TabSummary) => {
    try {
      await save(tab)
    } catch {
      // silently fail — user may not be authed
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-brown-900 dark:text-brown-100 mb-1">Tab Library</h1>
        <p className="text-brown-500 dark:text-brown-400 text-sm">
          Search thousands of guitar tabs · Pro feature
        </p>
      </div>

      {/* Search bar */}
      <div className="flex gap-3 mb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by song or artist…"
          className="flex-1 rounded-xl border border-brown-200 dark:border-brown-700 bg-white dark:bg-brown-900 text-brown-900 dark:text-brown-100 placeholder-brown-400 px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-brown-400"
        />
      </div>

      {/* Filters */}
      <div className="mb-6">
        <TabFilters filters={filters} onSet={setFilter} onClear={clearFilter} />
      </div>

      {/* States */}
      {status === 'loading' && (
        <div className="text-center py-16 text-brown-400 dark:text-brown-600">Loading…</div>
      )}

      {status === 'error' && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-400">
          {error === 'Pro subscription required'
            ? 'The Tab Library is a Pro feature. Upgrade to access it.'
            : error === 'Missing or invalid Authorization header'
              ? 'You need to be logged in to use the Tab Library.'
              : `Error: ${error}`}
        </div>
      )}

      {status === 'success' && result && (
        <>
          {result.items.length === 0 ? (
            <div className="text-center py-16 text-brown-400 dark:text-brown-500">
              No tabs found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            <>
              <p className="text-xs text-brown-400 dark:text-brown-600 mb-3">
                {result.items.length} result{result.items.length !== 1 ? 's' : ''} · page {page}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {result.items.map((tab) => (
                  <TabCard
                    key={tab.id}
                    tab={tab}
                    isSaved={isSaved(tab.id)}
                    onSave={handleSave}
                  />
                ))}
              </div>
              <Pagination
                page={page}
                hasMore={result.hasMore}
                onPrev={prevPage}
                onNext={nextPage}
              />
            </>
          )}
        </>
      )}

      {status === 'idle' && (
        <div className="text-center py-16 text-brown-400 dark:text-brown-500 text-sm">
          Start typing to search for tabs
        </div>
      )}
    </div>
  )
}
