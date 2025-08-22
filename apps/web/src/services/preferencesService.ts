import { UserPreferences, UpdatePreferencesRequest } from '../types/preferences'
import { tokenStorage } from '../utils/tokenStorage'

const API_URL = import.meta.env.VITE_API_URL || 'https://localhost:3001'

export class PreferencesApiService {
  static async getPreferences(): Promise<UserPreferences> {
    const token = tokenStorage.getAccessToken()
    if (!token) {
      console.warn('No access token found for preferences request')
      throw new Error('No access token found')
    }

    try {
      console.log(`Fetching preferences from: ${API_URL}/me/preferences`)
      
      const response = await fetch(`${API_URL}/me/preferences`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })

      console.log(`Preferences fetch response:`, response.status, response.statusText)

      if (!response.ok) {
        const errorText = await response.text()
        console.error('Preferences fetch error:', response.status, errorText)
        
        if (response.status === 401) {
          // Token might be expired, let auth store handle it
          throw new Error('Unauthorized')
        }
        throw new Error(`Failed to fetch preferences: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      console.log('Preferences data received:', data)
      return data.data
    } catch (error) {
      console.error('Network error fetching preferences:', error)
      throw error
    }
  }

  static async updatePreferences(preferences: UpdatePreferencesRequest): Promise<UserPreferences> {
    const token = tokenStorage.getAccessToken()
    if (!token) {
      console.warn('No access token found for preferences update')
      throw new Error('No access token found')
    }

    try {
      console.log(`Updating preferences at: ${API_URL}/me/preferences`, preferences)
      
      const response = await fetch(`${API_URL}/me/preferences`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(preferences),
      })

      console.log(`Preferences update response:`, response.status, response.statusText)

      if (!response.ok) {
        const errorText = await response.text()
        console.error('Preferences update error:', response.status, errorText)
        
        if (response.status === 401) {
          throw new Error('Unauthorized')
        }
        throw new Error(`Failed to update preferences: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      console.log('Updated preferences data received:', data)
      return data.data
    } catch (error) {
      console.error('Network error updating preferences:', error)
      throw error
    }
  }
}