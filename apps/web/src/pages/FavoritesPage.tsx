import { Link } from 'react-router-dom'
import { useFavorites } from '../hooks/useFavorites'

export function FavoritesPage() {
  const { favorites, loading, error, remove } = useFavorites()

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold text-brown-900 dark:text-brown-100 mb-1">Favorites</h1>
      <p className="text-brown-500 dark:text-brown-400 text-sm mb-8">Your saved tabs</p>

      {loading && (
        <div className="text-center py-16 text-brown-400 dark:text-brown-600">Loading…</div>
      )}

      {error && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-400">
          {error === 'Missing or invalid Authorization header'
            ? 'You need to be logged in to view your favorites.'
            : error}
        </div>
      )}

      {!loading && !error && favorites.length === 0 && (
        <div className="text-center py-20">
          <p className="text-brown-400 dark:text-brown-500 mb-4">No saved tabs yet.</p>
          <Link
            to="/tabs"
            className="text-sm px-5 py-2.5 rounded-xl bg-brown-700 text-white hover:bg-brown-600 transition-colors"
          >
            Browse Tab Library
          </Link>
        </div>
      )}

      {!loading && !error && favorites.length > 0 && (
        <div className="flex flex-col gap-3">
          {favorites.map((fav) => (
            <div
              key={fav.id}
              className="flex items-center justify-between gap-4 rounded-xl bg-white dark:bg-brown-900 border border-brown-100 dark:border-brown-800 px-4 py-3 shadow-sm"
            >
              <div className="min-w-0 flex-1">
                <Link
                  to={`/tabs/${encodeURIComponent(fav.tabId)}`}
                  className="font-medium text-brown-900 dark:text-brown-100 hover:underline truncate block"
                >
                  {fav.title}
                </Link>
                <p className="text-sm text-brown-500 dark:text-brown-400">{fav.artist}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {fav.difficulty && (
                  <span className="hidden sm:inline text-xs text-brown-400 dark:text-brown-500">
                    {fav.difficulty}
                  </span>
                )}
                <button
                  onClick={() => remove(fav.id)}
                  title="Remove from favorites"
                  className="text-brown-300 hover:text-red-500 dark:text-brown-600 dark:hover:text-red-400 transition-colors"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
