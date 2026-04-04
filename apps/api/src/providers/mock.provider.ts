import type { TabDetail, TabSearchResult, TabSummary } from '@guitar-world/types'
import type { TabProvider, TabSearchParams } from './tabs.interface.js'

const FIXTURE_TABS: TabSummary[] = [
  { id: 'mock:1', provider: 'mock', title: 'Wonderwall', artist: 'Oasis', difficulty: 'beginner', type: 'tab', rating: 4.7, version: 1, thumbnailUrl: null },
  { id: 'mock:2', provider: 'mock', title: 'Hotel California', artist: 'Eagles', difficulty: 'intermediate', type: 'tab', rating: 4.9, version: 2, thumbnailUrl: null },
  { id: 'mock:3', provider: 'mock', title: 'Stairway to Heaven', artist: 'Led Zeppelin', difficulty: 'intermediate', type: 'tab', rating: 4.8, version: 1, thumbnailUrl: null },
  { id: 'mock:4', provider: 'mock', title: 'Blackbird', artist: 'The Beatles', difficulty: 'intermediate', type: 'tab', rating: 4.6, version: 3, thumbnailUrl: null },
  { id: 'mock:5', provider: 'mock', title: 'Sweet Home Alabama', artist: 'Lynyrd Skynyrd', difficulty: 'beginner', type: 'chords', rating: 4.5, version: 1, thumbnailUrl: null },
  { id: 'mock:6', provider: 'mock', title: 'Wish You Were Here', artist: 'Pink Floyd', difficulty: 'beginner', type: 'tab', rating: 4.8, version: 2, thumbnailUrl: null },
  { id: 'mock:7', provider: 'mock', title: 'Nothing Else Matters', artist: 'Metallica', difficulty: 'intermediate', type: 'tab', rating: 4.7, version: 1, thumbnailUrl: null },
  { id: 'mock:8', provider: 'mock', title: 'Smoke on the Water', artist: 'Deep Purple', difficulty: 'beginner', type: 'tab', rating: 4.4, version: 1, thumbnailUrl: null },
  { id: 'mock:9', provider: 'mock', title: 'Tears in Heaven', artist: 'Eric Clapton', difficulty: 'intermediate', type: 'tab', rating: 4.9, version: 2, thumbnailUrl: null },
  { id: 'mock:10', provider: 'mock', title: 'Enter Sandman', artist: 'Metallica', difficulty: 'intermediate', type: 'tab', rating: 4.6, version: 1, thumbnailUrl: null },
  { id: 'mock:11', provider: 'mock', title: 'House of the Rising Sun', artist: 'The Animals', difficulty: 'beginner', type: 'tab', rating: 4.5, version: 1, thumbnailUrl: null },
  { id: 'mock:12', provider: 'mock', title: 'More Than Words', artist: 'Extreme', difficulty: 'intermediate', type: 'tab', rating: 4.7, version: 1, thumbnailUrl: null },
  { id: 'mock:13', provider: 'mock', title: 'Dust in the Wind', artist: 'Kansas', difficulty: 'intermediate', type: 'tab', rating: 4.8, version: 1, thumbnailUrl: null },
  { id: 'mock:14', provider: 'mock', title: 'Time of Your Life', artist: 'Green Day', difficulty: 'beginner', type: 'chords', rating: 4.3, version: 2, thumbnailUrl: null },
  { id: 'mock:15', provider: 'mock', title: 'Love of a Lifetime', artist: 'Firehouse', difficulty: 'beginner', type: 'chords', rating: 4.1, version: 1, thumbnailUrl: null },
  { id: 'mock:16', provider: 'mock', title: 'Eruption', artist: 'Van Halen', difficulty: 'advanced', type: 'tab', rating: 4.9, version: 1, thumbnailUrl: null },
  { id: 'mock:17', provider: 'mock', title: 'Comfortably Numb (Solo)', artist: 'Pink Floyd', difficulty: 'advanced', type: 'tab', rating: 4.9, version: 1, thumbnailUrl: null },
  { id: 'mock:18', provider: 'mock', title: 'Knocking on Heaven\'s Door', artist: 'Bob Dylan', difficulty: 'beginner', type: 'chords', rating: 4.2, version: 1, thumbnailUrl: null },
  { id: 'mock:19', provider: 'mock', title: 'The Trooper', artist: 'Iron Maiden', difficulty: 'advanced', type: 'bass', rating: 4.4, version: 1, thumbnailUrl: null },
  { id: 'mock:20', provider: 'mock', title: 'Alive', artist: 'Pearl Jam', difficulty: 'intermediate', type: 'tab', rating: 4.6, version: 1, thumbnailUrl: null },
]

const PREVIEW: Record<string, string> = {
  'mock:1': 'e|--3--3--3--3--|--3--3--3--3--|\nB|--3--3--3--3--|--3--3--3--3--|\nG|--0--0--0--0--|--0--0--0--0--|',
  'mock:2': 'e|--7--8--7--5--|--7--5--3--2--|\nB|--7--8--7--5--|--7--5--3--2--|\nG|--6--7--6--4--|--6--4--2--1--|',
  'mock:8': 'e|---------------|\nB|---------------|\nG|--0--3--5--3-5-|',
}

const TUNINGS: Record<string, string> = {
  'mock:16': 'EADGBe (standard)',
  'mock:17': 'EADGBe (standard)',
  'mock:19': 'EADGBe (bass)',
}

export class MockTabProvider implements TabProvider {
  readonly name = 'mock'

  async search(params: TabSearchParams): Promise<TabSearchResult> {
    const q = params.q.toLowerCase().trim()

    let results = q
      ? FIXTURE_TABS.filter(
          (t) =>
            t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q),
        )
      : [...FIXTURE_TABS]

    if (params.type) results = results.filter((t) => t.type === params.type)
    if (params.difficulty) results = results.filter((t) => t.difficulty === params.difficulty)

    const start = (params.page - 1) * params.pageSize
    const items = results.slice(start, start + params.pageSize)

    return {
      items,
      page: params.page,
      pageSize: params.pageSize,
      hasMore: start + items.length < results.length,
    }
  }

  async detail(tabId: string): Promise<TabDetail> {
    const tab = FIXTURE_TABS.find((t) => t.id === tabId)
    if (!tab) {
      const err = new Error(`Tab not found: ${tabId}`)
      ;(err as NodeJS.ErrnoException).code = 'NOT_FOUND'
      throw err
    }

    return {
      ...tab,
      contentUrl: null,
      previewContent: PREVIEW[tabId] ?? `e|--0--2--3--2--0--|\nB|--1--3--3--3--1--|\nG|--0--2--0--2--0--|`,
      tuning: TUNINGS[tabId] ?? 'EADGBe (standard)',
      capo: null,
      bpm: null,
      description: `Classic guitar arrangement of "${tab.title}" by ${tab.artist}.`,
      tags: [tab.difficulty ?? 'beginner', tab.type, tab.artist.toLowerCase().replace(/\s+/g, '-')],
      fetchedAt: new Date().toISOString(),
    }
  }
}
