import React from 'react'
import { useNavigate } from 'react-router-dom'
import { usePreferences } from '../hooks/usePreferences'
import { useTheme } from '../hooks/useTheme'
import { useSubscription } from '../hooks/useSubscription'
import { useAuthStore } from '../stores/authStore'

export const Settings: React.FC = () => {
  const navigate = useNavigate()
  const { preferences, updatePreferences, isUpdating, error, isLoading } = usePreferences()
  const { isDark, toggleTheme} = useTheme()
  const { subscriptionData, isLoading: subLoading, error: subError, isPremium, plan, status, createCheckoutSession, createPortalSession } = useSubscription()
  const { logout } = useAuthStore()

  const handleNotationChange = async (notation: 'tab' | 'standard' | 'both') => {
    try {
      await updatePreferences({ defaultNotation: notation })
    } catch (err) {
      console.error('Failed to update notation preference:', err)
    }
  }

  const handleSignOut = () => {
    logout()
    navigate('/login')
  }

  /* const handleThemeToggle = async () => {
    await updatePreferences({ darkMode: !isDark })
  } */

  // Show loading state only when actively loading (not on error)
  if (isLoading && !error) {
    return (
      <div className="animate-pulse">
        <div className="space-y-6">
          <div className="h-8 bg-surface rounded w-1/4"></div>
          <div className="space-y-4">
            <div className="h-16 bg-surface rounded"></div>
            <div className="h-16 bg-surface rounded"></div>
          </div>
        </div>
      </div>
    )
  }

  // Use fallback values if preferences failed to load
  const fallbackPreferences = preferences || {
    defaultNotation: 'tab' as const,
    darkMode: isDark
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-text mb-2">Settings</h1>
        <p className="text-text-secondary">Customize your sserafy experience</p>
        {error && (
          <div className="mt-2 p-2 bg-red-100 border border-red-300 rounded text-red-700 text-sm">
            Unable to sync with server. Changes will be saved locally.
          </div>
        )}
      </div>

      <div className="space-y-6">
        {/* Theme Settings */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-text">Appearance</h2>
            <p className="text-sm text-text-secondary mt-1">
              Choose how sserafy looks to you
            </p>
          </div>
          <div className="card-body">
            <div className="flex items-center justify-between">
              <div>
                <label htmlFor="theme-toggle" className="text-sm font-medium text-text">
                  Dark mode
                </label>
                <p className="text-sm text-text-secondary">
                  Toggle between light and dark themes
                </p>
              </div>
              <button
                id="theme-toggle"
                onClick={toggleTheme}
                disabled={isUpdating}
                className={`
                  relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                  focus:outline-none focus:ring-2 focus:ring-accent focus:ring-offset-2
                  disabled:opacity-50 disabled:cursor-not-allowed
                  ${isDark ? 'bg-accent' : 'bg-border'}
                `}
              >
                <span
                  className={`
                    inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                    ${isDark ? 'translate-x-6' : 'translate-x-1'}
                  `}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Notation Settings */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-text">Music Notation</h2>
            <p className="text-sm text-text-secondary mt-1">
              Choose your preferred notation display
            </p>
          </div>
          <div className="card-body">
            <div className="space-y-3">
              {[
                { value: 'tab', label: 'Tablature Only', description: 'Show guitar tabs only' },
                { value: 'standard', label: 'Standard Notation Only', description: 'Show standard music notation only' },
                { value: 'both', label: 'Both', description: 'Show both tablature and standard notation' },
              ].map((option) => (
                <label
                  key={option.value}
                  className={`
                    flex items-center p-3 rounded-lg border cursor-pointer transition-colors
                    ${fallbackPreferences.defaultNotation === option.value
                      ? 'border-accent bg-accent/5'
                      : 'border-border hover:bg-surface-secondary'
                    }
                    ${isUpdating ? 'cursor-not-allowed opacity-50' : ''}
                  `}
                >
                  <input
                    type="radio"
                    name="notation"
                    value={option.value}
                    checked={fallbackPreferences.defaultNotation === option.value}
                    onChange={() => handleNotationChange(option.value as 'tab' | 'standard' | 'both')}
                    disabled={isUpdating}
                    className="sr-only"
                  />
                  <div className={`
                    w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center
                    ${fallbackPreferences.defaultNotation === option.value
                      ? 'border-accent'
                      : 'border-border'
                    }
                  `}>
                    {fallbackPreferences.defaultNotation === option.value && (
                      <div className="w-2 h-2 rounded-full bg-accent"></div>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-text">{option.label}</div>
                    <div className="text-xs text-text-secondary">{option.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Subscription Settings */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-text">Subscription</h2>
            <p className="text-sm text-text-secondary mt-1">
              Manage your subscription and billing
            </p>
          </div>
          <div className="card-body">
            {subLoading ? (
              <div className="animate-pulse space-y-3">
                <div className="h-4 bg-surface rounded w-1/2"></div>
                <div className="h-4 bg-surface rounded w-1/3"></div>
              </div>
            ) : subError ? (
              <div className="space-y-4">
                <div className="p-3 bg-red-100 border border-red-300 rounded text-red-700 text-sm">
                  Failed to load subscription status: {subError}
                </div>
                <button 
                  onClick={createCheckoutSession}
                  className="btn btn-primary"
                >
                  Upgrade to Premium
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <div className="text-sm font-medium text-text">Current Plan</div>
                    <div className="text-sm text-text-secondary">
                      {plan === 'premium' ? 'Premium Plan' : 'Free Plan'}
                    </div>
                  </div>
                  <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                    isPremium 
                      ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300' 
                      : 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300'
                  }`}>
                    {isPremium ? 'Premium' : 'Free'}
                  </span>
                </div>

                {status && (
                  <div className="flex items-center justify-between py-2">
                    <div>
                      <div className="text-sm font-medium text-text">Status</div>
                      <div className="text-sm text-text-secondary">
                        Subscription status
                      </div>
                    </div>
                    <span className={`px-3 py-1 text-xs font-medium rounded-full capitalize ${
                      status === 'active' 
                        ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300'
                        : status === 'canceled' || status === 'past_due'
                        ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300'
                        : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300'
                    }`}>
                      {status}
                    </span>
                  </div>
                )}

                <div className="pt-4 border-t border-border flex gap-3">
                  {isPremium ? (
                    <button 
                      onClick={createPortalSession}
                      className="btn btn-secondary"
                    >
                      Manage Subscription
                    </button>
                  ) : (
                    <button 
                      onClick={createCheckoutSession}
                      className="btn btn-primary"
                    >
                      Upgrade to Premium
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Account Settings */}
        <div className="card">
          <div className="card-header">
            <h2 className="text-lg font-semibold text-text">Account</h2>
            <p className="text-sm text-text-secondary mt-1">
              Manage your account settings
            </p>
          </div>
          <div className="card-body">
            <div className="space-y-4">
              <div className="flex items-center justify-between py-2">
                <div>
                  <div className="text-sm font-medium text-text">Account Type</div>
                  <div className="text-sm text-text-secondary">Google OAuth</div>
                </div>
                <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full dark:bg-green-900 dark:text-green-300">
                  Connected
                </span>
              </div>
              
              <div className="pt-4 border-t border-border">
                <button 
                  onClick={handleSignOut}
                  className="btn btn-secondary text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}