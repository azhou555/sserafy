export interface TabSummary {
  id: string // provider-scoped, e.g. "mock:42"
  provider: string
  title: string
  artist: string
  difficulty: 'beginner' | 'intermediate' | 'advanced' | null
  type: 'tab' | 'chords' | 'bass' | 'drums'
  rating: number | null
  version: number | null
  thumbnailUrl: string | null
}

export interface TabSearchResult {
  items: TabSummary[]
  page: number
  pageSize: number
  hasMore: boolean
}

export interface TabDetail extends TabSummary {
  contentUrl: string | null
  previewContent: string | null
  tuning: string | null
  capo: number | null
  bpm: number | null
  description: string | null
  tags: string[]
  fetchedAt: string
}

export interface FavoriteSummary {
  id: string
  userId: string
  tabId: string
  provider: string
  providerTabId: string
  title: string
  artist: string
  difficulty: string | null
  type: string
  savedAt: string
}
