import { useParams, Link } from 'react-router-dom'
import { useTabDetail } from '../hooks/useTabDetail'
import { useFavorites } from '../hooks/useFavorites'

export function TabDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { detail, status, error } = useTabDetail(id ? decodeURIComponent(id) : undefined)
  const { isSaved, save } = useFavorites()

  if (status === 'loading') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center text-brown-400 dark:text-brown-600">
        Loading…
      </div>
    )
  }

  if (status === 'not_found') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-brown-500">Tab not found.</p>
        <Link to="/tabs" className="text-sm text-brown-600 hover:underline mt-2 block">
          ← Back to search
        </Link>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <p className="text-red-500 text-sm">{error}</p>
        <Link to="/tabs" className="text-sm text-brown-600 hover:underline mt-2 block">
          ← Back to search
        </Link>
      </div>
    )
  }

  if (!detail) return null

  const saved = isSaved(detail.id)

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      {/* Breadcrumb */}
      <Link to="/tabs" className="text-sm text-brown-500 hover:underline mb-4 block">
        ← Tab Library
      </Link>

      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-brown-900 dark:text-brown-100">{detail.title}</h1>
          <p className="text-brown-500 dark:text-brown-400 mt-1">{detail.artist}</p>
        </div>
        <button
          onClick={() => save(detail)}
          title={saved ? 'Saved to favorites' : 'Save to favorites'}
          className={`mt-1 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
            saved
              ? 'bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400 border border-red-200 dark:border-red-800'
              : 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300 hover:bg-brown-200 dark:hover:bg-brown-700'
          }`}
        >
          {saved ? '♥ Saved' : '♡ Save'}
        </button>
      </div>

      {/* Meta */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Type', value: detail.type },
          { label: 'Difficulty', value: detail.difficulty ?? '—' },
          { label: 'Tuning', value: detail.tuning ?? 'Standard' },
          { label: 'BPM', value: detail.bpm ? String(detail.bpm) : '—' },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-brown-50 dark:bg-brown-900 p-3 text-center">
            <p className="text-xs text-brown-400 dark:text-brown-500 mb-1">{label}</p>
            <p className="text-sm font-medium text-brown-800 dark:text-brown-200">{value}</p>
          </div>
        ))}
      </div>

      {/* Tags */}
      {detail.tags.length > 0 && (
        <div className="flex gap-2 flex-wrap mb-6">
          {detail.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-1 rounded-full bg-brown-100 dark:bg-brown-800 text-brown-600 dark:text-brown-400"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Description */}
      {detail.description && (
        <p className="text-sm text-brown-600 dark:text-brown-400 mb-6">{detail.description}</p>
      )}

      {/* Preview */}
      {detail.previewContent && (
        <div className="rounded-xl bg-brown-950 p-5 overflow-x-auto">
          <p className="text-xs text-brown-500 mb-3 uppercase tracking-wider">Preview</p>
          <pre className="text-green-400 text-sm font-mono leading-relaxed whitespace-pre">
            {detail.previewContent}
          </pre>
        </div>
      )}

      {/* Rating */}
      {detail.rating !== null && (
        <p className="text-sm text-brown-400 dark:text-brown-500 mt-4">
          ★ {detail.rating.toFixed(1)} / 5.0 · v{detail.version}
        </p>
      )}
    </div>
  )
}
