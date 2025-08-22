export interface UserPreferences {
  darkMode: boolean
  defaultNotation: 'tab' | 'standard' | 'both'
}

export interface UpdatePreferencesRequest {
  darkMode?: boolean
  defaultNotation?: 'tab' | 'standard' | 'both'
}