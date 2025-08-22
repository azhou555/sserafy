import { useState, useEffect } from 'react'
import { TabDetail, AddFavoriteRequest } from '../../services/tabService'

interface TabDetailModalProps {
  isOpen: boolean
  onClose: () => void
  tabDetail: TabDetail | null
  loading: boolean
  error: string | null
  onToggleFavorite: (favoriteData: AddFavoriteRequest) => void
  isFavorite: boolean
}

export function TabDetailModal({
  isOpen,
  onClose,
  tabDetail,
  loading,
  error,
  onToggleFavorite,
  isFavorite
}: TabDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'content' | 'info'>('content')

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }

    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  const handleToggleFavorite = () => {
    if (!tabDetail) return
    
    const favoriteData: AddFavoriteRequest = {
      externalId: tabDetail.id,
      provider: tabDetail.provider as 'ultimate-guitar' | 'songsterr',
      title: tabDetail.title,
      artist: tabDetail.artist,
      difficulty: tabDetail.difficulty,
      tabType: tabDetail.tabType as 'tab' | 'chords' | 'bass' | 'drums' | 'ukulele',
      previewUrl: tabDetail.previewUrl,
      sourceUrl: tabDetail.sourceUrl
    }
    
    onToggleFavorite(favoriteData)
  }

  const getDifficultyLabel = (difficulty?: number) => {
    if (!difficulty) return 'Unknown'
    const labels = ['', 'Beginner', 'Easy', 'Intermediate', 'Advanced', 'Expert']
    return labels[difficulty] || 'Unknown'
  }

  const formatTabContent = (content: string) => {
    // Basic formatting for guitar tabs
    return content.split('\n').map((line, index) => (
      <div key={index} className="font-mono text-sm leading-relaxed">
        {line || '\u00A0'} {/* Non-breaking space for empty lines */}
      </div>
    ))
  }

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
      onClick={handleBackdropClick}
    >
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex-1 min-w-0">
            {loading ? (
              <div className="animate-pulse">
                <div className="h-6 bg-gray-200 rounded w-64 mb-2" />
                <div className="h-4 bg-gray-200 rounded w-32" />
              </div>
            ) : tabDetail ? (
              <>
                <h2 className="text-2xl font-bold text-gray-900 truncate">
                  {tabDetail.title}
                </h2>
                <p className="text-gray-600">by {tabDetail.artist}</p>
              </>
            ) : (
              <h2 className="text-2xl font-bold text-gray-900">Tab Details</h2>
            )}
          </div>

          <div className="flex items-center gap-3 ml-4">
            {tabDetail && (
              <button
                onClick={handleToggleFavorite}
                className={`p-2 rounded-full transition-colors ${
                  isFavorite 
                    ? 'text-red-600 hover:text-red-700 bg-red-50' 
                    : 'text-gray-400 hover:text-red-600 hover:bg-red-50'
                }`}
                title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              >
                <svg 
                  className="w-6 h-6" 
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
            )}

            <button
              onClick={onClose}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-hidden">
          {error ? (
            <div className="p-6">
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
                <div className="text-red-600 mb-2">
                  <svg className="w-8 h-8 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.12 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>
                <p className="text-red-800 font-medium">Failed to Load Tab Details</p>
                <p className="text-red-600 text-sm mt-1">{error}</p>
              </div>
            </div>
          ) : loading ? (
            <div className="p-6">
              <div className="text-center">
                <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4" />
                <p className="text-gray-600">Loading tab details...</p>
              </div>
            </div>
          ) : tabDetail ? (
            <>
              {/* Tab navigation */}
              <div className="border-b border-gray-200 px-6">
                <nav className="-mb-px flex space-x-8">
                  <button
                    onClick={() => setActiveTab('content')}
                    className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === 'content'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Tab Content
                  </button>
                  <button
                    onClick={() => setActiveTab('info')}
                    className={`py-3 px-1 border-b-2 font-medium text-sm transition-colors ${
                      activeTab === 'info'
                        ? 'border-blue-500 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    Song Info
                  </button>
                </nav>
              </div>

              {/* Tab content */}
              <div className="flex-1 overflow-auto p-6">
                {activeTab === 'content' ? (
                  <div>
                    {tabDetail.content ? (
                      <div className="bg-gray-50 rounded-lg p-6">
                        <div className="mb-4">
                          <h3 className="text-lg font-medium text-gray-900 mb-2">Tablature</h3>
                          <p className="text-sm text-gray-600 mb-4">
                            Scroll horizontally to view the complete tab notation
                          </p>
                        </div>
                        
                        <div className="bg-white border border-gray-200 rounded p-4 overflow-x-auto">
                          <div className="text-gray-800 whitespace-pre">
                            {formatTabContent(tabDetail.content)}
                          </div>
                        </div>
                        
                        {tabDetail.notation && (
                          <div className="mt-6">
                            <h4 className="text-md font-medium text-gray-900 mb-2">Additional Notes</h4>
                            <p className="text-sm text-gray-600 bg-white border border-gray-200 rounded p-3">
                              {tabDetail.notation}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
                        <div className="text-gray-400 mb-4">
                          <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l6-3v13M9 9h6" />
                          </svg>
                        </div>
                        <h3 className="text-lg font-medium text-gray-900 mb-2">No Tab Content Available</h3>
                        <p className="text-gray-500 mb-4">
                          This tab doesn't have detailed content available for preview.
                        </p>
                        <a
                          href={tabDetail.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                        >
                          View Original Tab
                        </a>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Basic Info */}
                    <div className="bg-gray-50 rounded-lg p-6">
                      <h3 className="text-lg font-medium text-gray-900 mb-4">Song Information</h3>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Title
                          </label>
                          <p className="text-gray-900">{tabDetail.title}</p>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Artist
                          </label>
                          <p className="text-gray-900">{tabDetail.artist}</p>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Tab Type
                          </label>
                          <p className="text-gray-900 capitalize">{tabDetail.tabType}</p>
                        </div>
                        
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Difficulty
                          </label>
                          <p className="text-gray-900">
                            {tabDetail.difficulty ? getDifficultyLabel(tabDetail.difficulty) : 'Not specified'}
                          </p>
                        </div>
                        
                        {tabDetail.tuning && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Tuning
                            </label>
                            <p className="text-gray-900">{tabDetail.tuning}</p>
                          </div>
                        )}
                        
                        {tabDetail.capo !== undefined && (
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Capo
                            </label>
                            <p className="text-gray-900">
                              {tabDetail.capo === 0 ? 'No capo' : `Fret ${tabDetail.capo}`}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Source */}
                    <div className="bg-gray-50 rounded-lg p-6">
                      <h3 className="text-lg font-medium text-gray-900 mb-4">Source</h3>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-gray-600">Provided by</p>
                          <p className="text-gray-900 font-medium">
                            {tabDetail.provider === 'ultimate-guitar' ? 'Ultimate Guitar' : 'Songsterr'}
                          </p>
                        </div>
                        <a
                          href={tabDetail.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                        >
                          View Original
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Footer actions */}
        {tabDetail && (
          <div className="border-t border-gray-200 px-6 py-4 bg-gray-50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Source:</span>
                <span className="text-sm font-medium text-gray-900">
                  {tabDetail.provider === 'ultimate-guitar' ? 'Ultimate Guitar' : 'Songsterr'}
                </span>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={() => {
                    // TODO: Implement practice mode with this tab
                    console.log('Start practice with tab:', tabDetail.id)
                  }}
                  className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
                >
                  Practice This Tab
                </button>
                
                <button
                  onClick={onClose}
                  className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}