import { useEffect, useState } from 'react'
// import { useAuthStore } from '../stores/authStore'

const THEME_STORAGE_KEY = 'sserafy-theme'

export const useTheme = () => {
  const [localTheme, setLocalTheme] = useState(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'dark'
  })

  // For now, always use local storage (server preferences can be added later)
  const isDark = localTheme

  useEffect(() => {
    // Apply theme class to html element
    const root = document.documentElement
    if (isDark) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [isDark])

  const toggleTheme = () => {
    const newTheme = !isDark
    
    // Update local storage
    setLocalTheme(newTheme)
    localStorage.setItem(THEME_STORAGE_KEY, newTheme ? 'dark' : 'light')
  }

  return {
    isDark,
    toggleTheme,
  }
}