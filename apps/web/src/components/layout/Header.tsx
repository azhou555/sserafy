import React from 'react'
import { useAuthStore } from '../../stores/authStore'
import { ThemeToggle } from '../ui/ThemeToggle'

interface HeaderProps {
  onMenuClick: () => void
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { user, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
  }

  return (
    <header className="bg-surface border-b border-border sticky top-0 z-30">
      <div className="flex items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Left side */}
        <div className="flex items-center">
          {/* Mobile menu button */}
          <button
            type="button"
            className="lg:hidden btn btn-ghost p-2 mr-2"
            onClick={onMenuClick}
            aria-label="Open menu"
          >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          
          {/* Logo */}
          <div className="flex items-center">
            <h1 className="text-xl font-bold text-text">  sserafy</h1>
          </div>
        </div>

        {/* Right side */}
        <div className="flex items-center space-x-4">
          {/* Theme toggle */}
          <ThemeToggle />
          
          {/* User menu */}
          <div className="relative flex items-center">
            <div className="flex items-center space-x-3">
              <div className="text-sm">
                <span className="text-text-secondary">Welcome, </span>
                <span className="font-medium text-text">
                  {user?.firstName || user?.email || 'User'}
                </span>
              </div>
              
              <button
                onClick={handleLogout}
                className="btn btn-ghost text-sm"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}