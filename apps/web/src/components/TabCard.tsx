import { Link } from 'react-router-dom'
import type { TabSummary } from '@guitar-world/types'

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  intermediate: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  advanced: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
}

const TYPE_COLOR: Record<string, string> = {
  tab: 'bg-brown-100 text-brown-700 dark:bg-brown-800 dark:text-brown-300',
  chords: 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
  bass: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  drums: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
}

interface Props {
  tab: TabSummary
  isSaved?: boolean
  onSave?: (tab: TabSummary) => void
}

export function TabCard({ tab, isSaved, onSave }: Props) {
  return (
    <div className="flex flex-col gap-3 rounded-xl bg-white dark:bg-brown-900 border border-brown-100 dark:border-brown-800 p-4 shadow-sm hover:shadow-md transition-shadow">
      {/* Title + artist */}
      <div className="flex-1 min-w-0">
        <Link
          to={`/tabs/${encodeURIComponent(tab.id)}`}
          className="font-semibold text-brown-900 dark:text-brown-100 hover:underline truncate block"
        >
          {tab.title}
        </Link>
        <p className="text-sm text-brown-500 dark:text-brown-400 truncate">{tab.artist}</p>
      </div>

      {/* Badges + actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TYPE_COLOR[tab.type] ?? TYPE_COLOR.tab}`}>
          {tab.type}
        </span>
        {tab.difficulty && (
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${DIFFICULTY_COLOR[tab.difficulty] ?? ''}`}>
            {tab.difficulty}
          </span>
        )}
        {tab.rating !== null && (
          <span className="text-xs text-brown-400 dark:text-brown-500 ml-auto">
            ★ {tab.rating.toFixed(1)}
          </span>
        )}
        {onSave && (
          <button
            onClick={() => onSave(tab)}
            title={isSaved ? 'Saved' : 'Save to favorites'}
            className={`ml-auto p-1 rounded transition-colors ${
              isSaved
                ? 'text-red-500'
                : 'text-brown-300 hover:text-red-400 dark:text-brown-600 dark:hover:text-red-400'
            }`}
          >
            {isSaved ? '♥' : '♡'}
          </button>
        )}
      </div>
    </div>
  )
}
