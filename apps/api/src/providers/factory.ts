import type { TabProvider } from './tabs.interface.js'
import { MockTabProvider } from './mock.provider.js'

function createTabProvider(): TabProvider {
  const name = process.env.TAB_PROVIDER ?? 'mock'
  switch (name) {
    case 'mock':
      return new MockTabProvider()
    // case 'songsterr': return new SongsterrProvider(process.env.SONGSTERR_API_KEY!)
    default:
      throw new Error(`Unknown tab provider: ${name}`)
  }
}

export const tabProvider = createTabProvider()
