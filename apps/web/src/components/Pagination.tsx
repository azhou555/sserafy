interface Props {
  page: number
  hasMore: boolean
  onPrev: () => void
  onNext: () => void
}

export function Pagination({ page, hasMore, onPrev, onNext }: Props) {
  return (
    <div className="flex items-center justify-center gap-3 mt-6">
      <button
        onClick={onPrev}
        disabled={page <= 1}
        className="px-4 py-2 rounded-lg text-sm font-medium bg-white dark:bg-brown-900 border border-brown-200 dark:border-brown-700 text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-800 disabled:opacity-40 transition-colors"
      >
        ← Prev
      </button>
      <span className="text-sm text-brown-500 dark:text-brown-400">Page {page}</span>
      <button
        onClick={onNext}
        disabled={!hasMore}
        className="px-4 py-2 rounded-lg text-sm font-medium bg-white dark:bg-brown-900 border border-brown-200 dark:border-brown-700 text-brown-700 dark:text-brown-300 hover:bg-brown-50 dark:hover:bg-brown-800 disabled:opacity-40 transition-colors"
      >
        Next →
      </button>
    </div>
  )
}
