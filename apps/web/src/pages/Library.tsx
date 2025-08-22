import { useState, useEffect } from 'react'
import { PaidGate } from '../components/billing/PaidGate'
import { TabSearchForm } from '../components/tabs/TabSearchForm'
import { TabSearchResults } from '../components/tabs/TabSearchResults'
import { TabDetailModal } from '../components/tabs/TabDetailModal'
import { useTabSearch } from '../hooks/useTabSearch'
import { useFavorites } from '../hooks/useFavorites'
import { TabResult } from '../services/tabService'
import { unifiedTabService, UnifiedTabResult } from '../services/unifiedTabService'
import { FileService } from '../services/fileService'

export const Library = () => {
  const [activeTab, setActiveTab] = useState<'search' | 'favorites' | 'files'>('search')
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false)
  const [unifiedResults, setUnifiedResults] = useState<UnifiedTabResult[]>([])
  const [unifiedLoading, setUnifiedLoading] = useState(false)
  const [unifiedError, setUnifiedError] = useState<string | null>(null)
  const [searchSources, setSearchSources] = useState({ uploads: 0, local: 0, external: 0 })
  const [userFiles, setUserFiles] = useState<any[]>([])
  const [filesLoading, setFilesLoading] = useState(false)
  const [filesError, setFilesError] = useState<string | null>(null)
  
  const {
    searchResults,
    searchLoading,
    searchError,
    pagination,
    searchTabs,
    loadMoreTabs,
    getTabDetail,
    tabDetail,
    detailLoading,
    detailError
  } = useTabSearch()

  const {
    favorites,
    loading: favoritesLoading,
    error: favoritesError,
    addFavorite,
    removeFavorite,
    isFavorite
  } = useFavorites()

  // Load user files when switching to files tab
  useEffect(() => {
    if (activeTab === 'files') {
      loadUserFiles()
    }
  }, [activeTab])

  const loadUserFiles = async () => {
    setFilesLoading(true)
    setFilesError(null)
    try {
      const files = await FileService.listFiles()
      setUserFiles(files)
    } catch (error) {
      setFilesError(error instanceof Error ? error.message : 'Failed to load files')
    } finally {
      setFilesLoading(false)
    }
  }

  const handleUnifiedSearch = async (searchParams: any) => {
    setUnifiedLoading(true)
    setUnifiedError(null)
    try {
      const results = await unifiedTabService.searchAllSources({
        ...searchParams,
        includeUserFiles: true,
        includeLocalTabs: true,
        includeExternalTabs: true
      })
      setUnifiedResults(results.results)
      setSearchSources(results.sources)
    } catch (error) {
      setUnifiedError(error instanceof Error ? error.message : 'Search failed')
    } finally {
      setUnifiedLoading(false)
    }
  }

  const handleToggleFavorite = async (tab: TabResult | UnifiedTabResult) => {
    if (isFavorite(tab.id, tab.provider)) {
      // Find the favorite to remove
      const favorite = favorites.find(fav => fav.externalId === tab.id && fav.provider === tab.provider)
      if (favorite) {
        await removeFavorite(favorite.id)
      }
    } else {
      await addFavorite({
        externalId: tab.id,
        provider: tab.provider as 'ultimate-guitar' | 'songsterr',
        title: tab.title,
        artist: tab.artist,
        difficulty: tab.difficulty,
        tabType: tab.tabType as 'tab' | 'chords' | 'bass' | 'drums' | 'ukulele',
        previewUrl: tab.previewUrl,
        sourceUrl: tab.sourceUrl
      })
    }
  }

  const handleViewDetail = async (id: string, provider: string, source?: 'upload' | 'local' | 'external') => {
    if (source) {
      // Use unified service for detailed view
      try {
        const detail = await unifiedTabService.getTabDetail(id, provider, source)
        // TODO: Set the detail in state for modal
        setIsDetailModalOpen(true)
      } catch (error) {
        console.error('Error getting tab detail:', error)
      }
    } else {
      // Use original method for backwards compatibility
      getTabDetail(id, provider)
      setIsDetailModalOpen(true)
    }
  }

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false)
  }

  const handleToggleFavoriteFromModal = async (favoriteData: any) => {
    const isCurrentlyFavorite = isFavorite(favoriteData.externalId, favoriteData.provider)
    
    if (isCurrentlyFavorite) {
      const favorite = favorites.find(fav => 
        fav.externalId === favoriteData.externalId && 
        fav.provider === favoriteData.provider
      )
      if (favorite) {
        await removeFavorite(favorite.id)
      }
    } else {
      await addFavorite(favoriteData)
    }
  }

  return (
    <PaidGate feature="the tab library">
      <div className="max-w-7xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-4">Tab Library</h1>
        <p className="text-gray-600">
          Search thousands of guitar tabs and chord charts from popular sources
        </p>
      </div>

        {/* Tab navigation */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            <button
              onClick={() => setActiveTab('search')}
              className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'search'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              🔍 Search All Sources
            </button>
            <button
              onClick={() => setActiveTab('files')}
              className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'files'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              📁 My Files ({userFiles.length})
            </button>
            <button
              onClick={() => setActiveTab('favorites')}
              className={`py-2 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'favorites'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              ❤️ Favorites ({favorites.length})
            </button>
          </nav>
        </div>

        {/* Tab content */}
        {activeTab === 'search' ? (
          <div>
            <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-800 text-sm">
                🔍 <strong>Enhanced Search:</strong> Search across your uploaded files, local tabs, and external providers all at once!
                {searchSources.uploads + searchSources.local + searchSources.external > 0 && (
                  <span className="ml-2">
                    Found: {searchSources.uploads} uploads, {searchSources.local} local tabs, {searchSources.external} external tabs
                  </span>
                )}
              </p>
            </div>
            <TabSearchForm onSearch={handleUnifiedSearch} loading={unifiedLoading} />
            {unifiedResults.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {unifiedResults.map((result) => (
                    <div key={`${result.source}-${result.id}`} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-lg leading-tight truncate" title={result.title}>
                            {result.title}
                          </h3>
                          <p className="text-gray-600 text-sm truncate" title={result.artist}>
                            by {result.artist}
                          </p>
                        </div>
                        
                        <button
                          onClick={() => handleToggleFavorite(result)}
                          className={`ml-2 p-1 rounded-full ${
                            isFavorite(result.id, result.provider)
                              ? 'text-red-600 hover:text-red-700'
                              : 'text-gray-400 hover:text-red-600'
                          }`}
                          title={isFavorite(result.id, result.provider) ? 'Remove from favorites' : 'Add to favorites'}
                        >
                          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                          </svg>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 mb-3">
                        <span className={`inline-block text-xs px-2 py-1 rounded ${
                          result.source === 'upload' ? 'bg-green-100 text-green-800' :
                          result.source === 'local' ? 'bg-blue-100 text-blue-800' :
                          'bg-purple-100 text-purple-800'
                        }`}>
                          {result.source === 'upload' ? '📁 Your File' : 
                           result.source === 'local' ? '🎵 Local Tab' : 
                           `🌐 ${result.provider}`}
                        </span>
                        
                        <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
                          {result.tabType.charAt(0).toUpperCase() + result.tabType.slice(1)}
                        </span>
                        
                        {result.difficulty && (
                          <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
                            Level {result.difficulty}
                          </span>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleViewDetail(result.id, result.provider, result.source)}
                          className="flex-1 bg-blue-600 text-white py-2 px-3 rounded-md hover:bg-blue-700 text-sm font-medium"
                        >
                          View Tab
                        </button>
                        
                        {result.source === 'external' && (
                          <a
                            href={result.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium"
                          >
                            Original
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : unifiedLoading ? (
              <div className="text-center py-8">
                <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="mt-2 text-gray-600">Searching all sources...</p>
              </div>
            ) : unifiedError ? (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <p className="text-red-800">{unifiedError}</p>
              </div>
            ) : (
              <div className="text-center py-12 bg-gray-50 rounded-lg">
                <div className="text-gray-400 text-4xl mb-4">🎸</div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Search for tabs</h3>
                <p className="text-gray-500">
                  Enter a song title, artist, or keyword to search across all your sources
                </p>
              </div>
            )}
          </div>
        ) : activeTab === 'files' ? (
          <div>
            {filesError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-800">{filesError}</p>
              </div>
            )}

            {filesLoading ? (
              <div className="text-center py-8">
                <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="mt-2 text-gray-600">Loading your files...</p>
              </div>
            ) : userFiles.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
                <div className="text-gray-400 mb-4">
                  <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No files uploaded yet</h3>
                <p className="text-gray-500 mb-4">
                  Upload your guitar tab files to see them here.
                </p>
                <a
                  href="/files"
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                  Upload Files
                </a>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {userFiles.map((file) => (
                  <div key={file.id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg leading-tight truncate" title={file.originalName}>
                          {file.originalName.replace(/\.[^/.]+$/, '')}
                        </h3>
                        <p className="text-gray-600 text-sm">
                          Your Upload
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <span className="inline-block bg-green-100 text-green-800 text-xs px-2 py-1 rounded">
                        📁 {file.fileType.toUpperCase()}
                      </span>
                      
                      <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
                        {new Date(file.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleViewDetail(`file-${file.id}`, 'uploads', 'upload')}
                        className="flex-1 bg-blue-600 text-white py-2 px-3 rounded-md hover:bg-blue-700 text-sm font-medium"
                      >
                        View Tab
                      </button>
                      
                      <a
                        href={file.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium"
                      >
                        Download
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            {favoritesError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                <p className="text-red-800">{favoritesError}</p>
              </div>
            )}

            {favoritesLoading ? (
              <div className="text-center py-8">
                <div className="inline-block w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
                <p className="mt-2 text-gray-600">Loading favorites...</p>
              </div>
            ) : favorites.length === 0 ? (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
                <div className="text-gray-400 mb-4">
                  <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                  </svg>
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No favorites yet</h3>
                <p className="text-gray-500 mb-4">
                  Search for tabs and click the heart icon to add them to your favorites.
                </p>
                <button
                  onClick={() => setActiveTab('search')}
                  className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
                >
                  Start Searching
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {favorites.map((favorite) => (
                  <div key={favorite.id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-lg leading-tight truncate" title={favorite.title}>
                          {favorite.title}
                        </h3>
                        <p className="text-gray-600 text-sm truncate" title={favorite.artist}>
                          by {favorite.artist}
                        </p>
                      </div>
                      
                      <button
                        onClick={() => removeFavorite(favorite.id)}
                        className="ml-2 p-1 rounded-full text-red-600 hover:text-red-700"
                        title="Remove from favorites"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <span className="inline-block bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded">
                        {favorite.tabType.charAt(0).toUpperCase() + favorite.tabType.slice(1)}
                      </span>
                      
                      {favorite.difficulty && (
                        <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded">
                          Level {favorite.difficulty}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        onClick={() => handleViewDetail(favorite.externalId, favorite.provider)}
                        className="flex-1 bg-blue-600 text-white py-2 px-3 rounded-md hover:bg-blue-700 text-sm font-medium"
                      >
                        View Tab
                      </button>
                      
                      <a
                        href={favorite.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50 text-sm font-medium"
                      >
                        Original
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Detail Modal */}
        <TabDetailModal
          isOpen={isDetailModalOpen}
          onClose={handleCloseDetailModal}
          tabDetail={tabDetail}
          loading={detailLoading}
          error={detailError}
          onToggleFavorite={handleToggleFavoriteFromModal}
          isFavorite={tabDetail ? isFavorite(tabDetail.id, tabDetail.provider) : false}
        />
      </div>
    </PaidGate>
  )
}