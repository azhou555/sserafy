import { useState } from 'react'
import { TabSearchParams } from '../../services/tabService'

interface TabSearchFormProps {
  onSearch: (params: TabSearchParams) => void
  loading?: boolean
}

export function TabSearchForm({ onSearch, loading = false }: TabSearchFormProps) {
  const [query, setQuery] = useState('')
  const [artist, setArtist] = useState('')
  const [tabType, setTabType] = useState<TabSearchParams['tabType']>()
  const [difficulty, setDifficulty] = useState<number>()
  const [provider, setProvider] = useState<TabSearchParams['provider']>()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!query.trim()) return

    onSearch({
      query: query.trim(),
      ...(artist.trim() && { artist: artist.trim() }),
      ...(tabType && { tabType }),
      ...(difficulty && { difficulty }),
      ...(provider && { provider }),
      page: 1
    })
  }

  const handleClear = () => {
    setQuery('')
    setArtist('')
    setTabType(undefined)
    setDifficulty(undefined)
    setProvider(undefined)
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-md mb-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
        {/* Query */}
        <div>
          <label htmlFor="query" className="block text-sm font-medium text-gray-700 mb-1">
            Song or Artist *
          </label>
          <input
            type="text"
            id="query"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for tabs..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
            required
          />
        </div>

        {/* Artist filter */}
        <div>
          <label htmlFor="artist" className="block text-sm font-medium text-gray-700 mb-1">
            Artist
          </label>
          <input
            type="text"
            id="artist"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Filter by artist..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Tab type */}
        <div>
          <label htmlFor="tabType" className="block text-sm font-medium text-gray-700 mb-1">
            Tab Type
          </label>
          <select
            id="tabType"
            value={tabType || ''}
            onChange={(e) => setTabType(e.target.value as TabSearchParams['tabType'] || undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Types</option>
            <option value="tab">Guitar Tab</option>
            <option value="chords">Chords</option>
            <option value="bass">Bass Tab</option>
            <option value="drums">Drums</option>
            <option value="ukulele">Ukulele</option>
          </select>
        </div>

        {/* Difficulty */}
        <div>
          <label htmlFor="difficulty" className="block text-sm font-medium text-gray-700 mb-1">
            Difficulty
          </label>
          <select
            id="difficulty"
            value={difficulty || ''}
            onChange={(e) => setDifficulty(e.target.value ? parseInt(e.target.value) : undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Levels</option>
            <option value="1">Beginner (1)</option>
            <option value="2">Easy (2)</option>
            <option value="3">Intermediate (3)</option>
            <option value="4">Advanced (4)</option>
            <option value="5">Expert (5)</option>
          </select>
        </div>

        {/* Provider */}
        <div>
          <label htmlFor="provider" className="block text-sm font-medium text-gray-700 mb-1">
            Source
          </label>
          <select
            id="provider"
            value={provider || ''}
            onChange={(e) => setProvider(e.target.value as TabSearchParams['provider'] || undefined)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Sources</option>
            <option value="ultimate-guitar">Ultimate Guitar</option>
            <option value="songsterr">Songsterr</option>
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {loading && (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          )}
          Search Tabs
        </button>
        
        <button
          type="button"
          onClick={handleClear}
          className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
        >
          Clear
        </button>
      </div>
    </form>
  )
}