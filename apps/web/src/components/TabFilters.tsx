import type { SearchFilters } from '../hooks/useTabSearch'

interface Props {
  filters: SearchFilters
  onSet: <K extends keyof SearchFilters>(key: K, value: SearchFilters[K]) => void
  onClear: (key: keyof SearchFilters) => void
}

const TYPES = ['tab', 'chords', 'bass', 'drums'] as const
const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const

export function TabFilters({ filters, onSet, onClear }: Props) {
  return (
    <div className="flex gap-3 flex-wrap">
      {/* Type filter */}
      <select
        value={filters.type ?? ''}
        onChange={(e) => {
          if (e.target.value) onSet('type', e.target.value as SearchFilters['type'])
          else onClear('type')
        }}
        className="text-sm rounded-lg border border-brown-200 dark:border-brown-700 bg-white dark:bg-brown-900 text-brown-800 dark:text-brown-200 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brown-400"
      >
        <option value="">All types</option>
        {TYPES.map((t) => (
          <option key={t} value={t}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </option>
        ))}
      </select>

      {/* Difficulty filter */}
      <select
        value={filters.difficulty ?? ''}
        onChange={(e) => {
          if (e.target.value) onSet('difficulty', e.target.value as SearchFilters['difficulty'])
          else onClear('difficulty')
        }}
        className="text-sm rounded-lg border border-brown-200 dark:border-brown-700 bg-white dark:bg-brown-900 text-brown-800 dark:text-brown-200 px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-brown-400"
      >
        <option value="">All levels</option>
        {DIFFICULTIES.map((d) => (
          <option key={d} value={d}>
            {d.charAt(0).toUpperCase() + d.slice(1)}
          </option>
        ))}
      </select>
    </div>
  )
}
