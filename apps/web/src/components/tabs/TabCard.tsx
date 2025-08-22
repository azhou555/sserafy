import { useState } from 'react'
import { TabResult } from '../../services/tabService'

interface TabCardProps {
  tab: TabResult
  onViewDetail: (id: string, provider: string) => void
  onToggleFavorite: (tab: TabResult) => void
  isFavorite: boolean
  loading?: boolean
}

export function TabCard({ tab, onViewDetail, onToggleFavorite, isFavorite, loading = false }: TabCardProps) {
  const [imageError, setImageError] = useState(false)

  const getDifficultyColor = (difficulty?: number) => {
    if (!difficulty) return 'bg-gray-100 text-gray-600'
    
    switch (difficulty) {
      case 1: return 'bg-green-100 text-green-800'
      case 2: return 'bg-blue-100 text-blue-800'
      case 3: return 'bg-yellow-100 text-yellow-800'
      case 4: return 'bg-orange-100 text-orange-800'
      case 5: return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-600'
    }
  }

  const getDifficultyLabel = (difficulty?: number) => {
    if (!difficulty) return 'Unknown'
    
    const labels = ['', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert']
    return labels[difficulty] || 'Unknown'
  }

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.stopPropagation()
    onToggleFavorite(tab)
  }

  const handleViewDetail = () => {
    onViewDetail(tab.id, tab.provider)
  }

  const formatTabType = (type: string) => {
    return type.charAt(0).toUpperCase() + type.slice(1)
  }

  return (
    <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 overflow-hidden">
      {/* Preview image */}
      {tab.previewUrl && !imageError && (
        <div className="h-32 bg-gray-200 overflow-hidden">
          <img
            src={tab.previewUrl}
            alt={`${tab.title} preview`}
            className="w-full h-full object-cover"
            onError={() => setImageError(true)}
          />
        </div>
      )}

      <div className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-lg leading-tight truncate" title={tab.title}>
              {tab.title}
            </h3>
            <p className="text-gray-600 text-sm truncate" title={tab.artist}>
              by {tab.artist}
            </p>
          </div>
          
          <button
            onClick={handleToggleFavorite}
            className={`ml-2 p-1 rounded-full transition-colors ${
              isFavorite 
                ? 'text-red-600 hover:text-red-700' 
                : 'text-gray-400 hover:text-red-600'
            }`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <svg 
              className="w-5 h-5" 
              fill={isFavorite ? 'currentColor' : 'none'}
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" 
              />
            </svg>
          </button>
        </div>

        {/* Metadata */}
        <div className="flex items-center gap-2 mb-3">
          <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
            {formatTabType(tab.tabType)}
          </span>
          
          {tab.difficulty && (
            <span className={`inline-block text-xs px-2 py-1 rounded ${getDifficultyColor(tab.difficulty)}`}>
              {getDifficultyLabel(tab.difficulty)}
            </span>
          )}
          
          <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
            {tab.provider === 'ultimate-guitar' ? 'Ultimate Guitar' : 'Songsterr'}
          </span>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={handleViewDetail}
            disabled={loading}
            className="flex-1 bg-blue-600 text-white py-2 px-3 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-sm font-medium"
          >
            {loading ? 'Loading...' : 'View Tab'}
          </button>
          
          <a
            href={tab.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium"
          >
            Original
          </a>
        </div>
      </div>
    </div>
  )
}