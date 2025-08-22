import { describe, it, expect, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { render } from './utils'
import { Library } from '../pages/Library'
import { tabService } from '../services/tabService'
import { authService } from '../services/authService'

// Mock services
vi.mock('../services/tabService', () => ({
  tabService: {
    searchTabs: vi.fn(),
    getTabDetail: vi.fn(),
    addFavorite: vi.fn(),
    removeFavorite: vi.fn(),
    getFavorites: vi.fn()
  }
}))

vi.mock('../services/authService', () => ({
  authService: {
    getCurrentUser: vi.fn()
  }
}))

// Mock the billing store to simulate premium user
vi.mock('../stores/billingStore', () => ({
  useBilling: () => ({
    subscription: {
      status: 'active',
      plan: 'premium'
    },
    loading: false
  })
}))

const mockTabService = vi.mocked(tabService)
const mockAuthService = vi.mocked(authService)

describe('Tab Library E2E Flow', () => {
  const mockSearchResults = {
    data: [
      {
        id: '1',
        title: 'Wonderwall',
        artist: 'Oasis',
        difficulty: 2,
        tabType: 'chords',
        previewUrl: 'https://example.com/preview1',
        sourceUrl: 'https://example.com/tab1',
        provider: 'ultimate-guitar'
      },
      {
        id: '2',
        title: 'Stairway to Heaven',
        artist: 'Led Zeppelin',
        difficulty: 4,
        tabType: 'tab',
        previewUrl: 'https://example.com/preview2',
        sourceUrl: 'https://example.com/tab2',
        provider: 'ultimate-guitar'
      }
    ],
    pagination: {
      page: 1,
      limit: 20,
      total: 2,
      hasMore: false
    },
    cached: false
  }

  const mockTabDetail = {
    data: {
      id: '1',
      title: 'Wonderwall',
      artist: 'Oasis',
      difficulty: 2,
      tabType: 'chords',
      sourceUrl: 'https://example.com/tab1',
      provider: 'ultimate-guitar',
      content: 'Em7 G D C\nToday is gonna be the day...',
      tuning: 'Standard',
      capo: 2
    },
    cached: false
  }

  const mockFavorite = {
    id: 'fav-1',
    externalId: '1',
    provider: 'ultimate-guitar',
    title: 'Wonderwall',
    artist: 'Oasis',
    difficulty: 2,
    tabType: 'chords',
    sourceUrl: 'https://example.com/tab1',
    createdAt: '2023-01-01T00:00:00Z'
  }

  beforeEach(() => {
    vi.clearAllMocks()
    
    // Mock authenticated premium user
    mockAuthService.getCurrentUser.mockReturnValue({
      id: '1',
      email: 'test@example.com'
    })

    // Default empty favorites
    mockTabService.getFavorites.mockResolvedValue({ data: [] })
  })

  it('should complete the full search → detail → favorite flow', async () => {
    const user = userEvent.setup()

    // Setup mocks
    mockTabService.searchTabs.mockResolvedValue(mockSearchResults)
    mockTabService.getTabDetail.mockResolvedValue(mockTabDetail)
    mockTabService.addFavorite.mockResolvedValue({
      message: 'Tab added to favorites',
      data: mockFavorite
    })

    render(<Library />)

    // Should show search tab by default
    expect(screen.getByText('Search Tabs')).toBeInTheDocument()
    expect(screen.getByText('Search thousands of guitar tabs and chord charts from popular sources')).toBeInTheDocument()

    // Fill in search form
    const queryInput = screen.getByPlaceholderText('Search for tabs...')
    const tabTypeSelect = screen.getByLabelText('Tab Type')
    const searchButton = screen.getByRole('button', { name: /search tabs/i })

    await user.type(queryInput, 'wonderwall')
    await user.selectOptions(tabTypeSelect, 'chords')
    await user.click(searchButton)

    // Should show loading state
    expect(screen.getByText('Search Tabs')).toBeInTheDocument()

    // Wait for search results
    await waitFor(() => {
      expect(screen.getByText('Wonderwall')).toBeInTheDocument()
      expect(screen.getByText('by Oasis')).toBeInTheDocument()
      expect(screen.getByText('Stairway to Heaven')).toBeInTheDocument()
      expect(screen.getByText('by Led Zeppelin')).toBeInTheDocument()
    })

    // Verify search was called with correct parameters
    expect(mockTabService.searchTabs).toHaveBeenCalledWith({
      query: 'wonderwall',
      tabType: 'chords',
      page: 1
    })

    // Click on first tab to view details
    const viewTabButtons = screen.getAllByText('View Tab')
    await user.click(viewTabButtons[0])

    // Verify detail was requested
    expect(mockTabService.getTabDetail).toHaveBeenCalledWith('1', 'ultimate-guitar')

    // Add tab to favorites by clicking heart icon
    const favoriteButtons = screen.getAllByTitle('Add to favorites')
    await user.click(favoriteButtons[0])

    // Verify favorite was added
    expect(mockTabService.addFavorite).toHaveBeenCalledWith({
      externalId: '1',
      provider: 'ultimate-guitar',
      title: 'Wonderwall',
      artist: 'Oasis',
      difficulty: 2,
      tabType: 'chords',
      previewUrl: 'https://example.com/preview1',
      sourceUrl: 'https://example.com/tab1'
    })

    // Switch to favorites tab
    mockTabService.getFavorites.mockResolvedValue({ data: [mockFavorite] })
    const favoritesTab = screen.getByText('My Favorites (0)')
    await user.click(favoritesTab)

    // Should show favorites content
    await waitFor(() => {
      expect(screen.getByText('Wonderwall')).toBeInTheDocument()
      expect(screen.getByText('by Oasis')).toBeInTheDocument()
    })

    // Should be able to remove from favorites
    const removeFavoriteButton = screen.getByTitle('Remove from favorites')
    mockTabService.removeFavorite.mockResolvedValue({ message: 'Tab removed from favorites' })
    
    await user.click(removeFavoriteButton)

    expect(mockTabService.removeFavorite).toHaveBeenCalledWith('fav-1')
  })

  it('should show empty state when no search results', async () => {
    const user = userEvent.setup()

    mockTabService.searchTabs.mockResolvedValue({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, hasMore: false }
    })

    render(<Library />)

    // Search for something that returns no results
    const queryInput = screen.getByPlaceholderText('Search for tabs...')
    const searchButton = screen.getByRole('button', { name: /search tabs/i })

    await user.type(queryInput, 'nonexistentsong')
    await user.click(searchButton)

    await waitFor(() => {
      expect(screen.getByText('No tabs found')).toBeInTheDocument()
      expect(screen.getByText('Try adjusting your search terms or filters to find more results.')).toBeInTheDocument()
    })
  })

  it('should show empty favorites state', async () => {
    const user = userEvent.setup()

    mockTabService.getFavorites.mockResolvedValue({ data: [] })

    render(<Library />)

    // Switch to favorites tab
    const favoritesTab = screen.getByText('My Favorites (0)')
    await user.click(favoritesTab)

    await waitFor(() => {
      expect(screen.getByText('No favorites yet')).toBeInTheDocument()
      expect(screen.getByText('Search for tabs and click the heart icon to add them to your favorites.')).toBeInTheDocument()
    })

    // Should have button to switch back to search
    const startSearchingButton = screen.getByRole('button', { name: /start searching/i })
    await user.click(startSearchingButton)

    expect(screen.getByText('Search Tabs')).toBeInTheDocument()
  })

  it('should handle search errors gracefully', async () => {
    const user = userEvent.setup()

    mockTabService.searchTabs.mockRejectedValue(new Error('External service temporarily unavailable'))

    render(<Library />)

    const queryInput = screen.getByPlaceholderText('Search for tabs...')
    const searchButton = screen.getByRole('button', { name: /search tabs/i })

    await user.type(queryInput, 'test')
    await user.click(searchButton)

    await waitFor(() => {
      expect(screen.getByText('Search Error')).toBeInTheDocument()
      expect(screen.getByText('External service temporarily unavailable')).toBeInTheDocument()
    })
  })

  it('should filter search results by difficulty', async () => {
    const user = userEvent.setup()

    mockTabService.searchTabs.mockResolvedValue(mockSearchResults)

    render(<Library />)

    const queryInput = screen.getByPlaceholderText('Search for tabs...')
    const difficultySelect = screen.getByLabelText('Difficulty')
    const searchButton = screen.getByRole('button', { name: /search tabs/i })

    await user.type(queryInput, 'test')
    await user.selectOptions(difficultySelect, '2')
    await user.click(searchButton)

    expect(mockTabService.searchTabs).toHaveBeenCalledWith({
      query: 'test',
      difficulty: 2,
      page: 1
    })
  })

  it('should clear search form', async () => {
    const user = userEvent.setup()

    render(<Library />)

    const queryInput = screen.getByPlaceholderText('Search for tabs...')
    const artistInput = screen.getByPlaceholderText('Filter by artist...')
    const clearButton = screen.getByRole('button', { name: /clear/i })

    await user.type(queryInput, 'test query')
    await user.type(artistInput, 'test artist')

    expect(queryInput).toHaveValue('test query')
    expect(artistInput).toHaveValue('test artist')

    await user.click(clearButton)

    expect(queryInput).toHaveValue('')
    expect(artistInput).toHaveValue('')
  })
})