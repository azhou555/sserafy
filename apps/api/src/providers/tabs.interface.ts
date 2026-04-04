import type { TabDetail, TabSearchResult } from '@guitar-world/types'

export interface TabSearchParams {
  q: string
  page: number
  pageSize: number
  type?: 'tab' | 'chords' | 'bass' | 'drums'
  difficulty?: 'beginner' | 'intermediate' | 'advanced'
}

export interface TabProvider {
  readonly name: string
  search(params: TabSearchParams): Promise<TabSearchResult>
  detail(tabId: string): Promise<TabDetail>
}
