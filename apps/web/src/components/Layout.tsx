import { NavLink, Outlet } from 'react-router-dom'
import { useDarkMode } from '../hooks/useDarkMode'

const NAV = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/tuner', label: 'Tuner', icon: '🎸' },
  { to: '/tabs', label: 'Tab Library', icon: '🎵' },
  { to: '/favorites', label: 'Favorites', icon: '♥' },
  { to: '/upload', label: 'Upload Tabs', icon: '📄' },
  { to: '/lessons', label: 'Learning Path', icon: '📚' },
]

export function Layout() {
  const { dark, toggle } = useDarkMode()

  return (
    <div className="flex min-h-screen bg-brown-50 dark:bg-brown-950 text-brown-900 dark:text-brown-100">
      {/* Sidebar */}
      <aside className="hidden md:flex flex-col w-56 shrink-0 bg-brown-800 dark:bg-brown-900 text-brown-100">
        <div className="px-5 py-5 border-b border-brown-700">
          <span className="font-bold text-xl tracking-tight">Guitar World</span>
        </div>

        <nav className="flex flex-col gap-1 p-3 flex-1">
          {NAV.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brown-600 text-white'
                    : 'text-brown-300 hover:bg-brown-700 hover:text-white'
                }`
              }
            >
              <span className="text-base">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-brown-700">
          <button
            onClick={toggle}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-brown-300 hover:bg-brown-700 hover:text-white transition-colors"
          >
            <span>{dark ? '☀️' : '🌙'}</span>
            {dark ? 'Light mode' : 'Dark mode'}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="md:hidden fixed top-0 inset-x-0 z-50 flex items-center justify-between px-4 py-3 bg-brown-800 dark:bg-brown-900 text-brown-100">
        <span className="font-bold tracking-tight">Guitar World</span>
        <button onClick={toggle} className="text-brown-300 hover:text-white transition-colors">
          {dark ? '☀️' : '🌙'}
        </button>
      </div>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 flex bg-brown-800 dark:bg-brown-900 border-t border-brown-700">
        {NAV.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex-1 flex flex-col items-center py-2 text-xs font-medium transition-colors ${
                isActive ? 'text-white' : 'text-brown-400 hover:text-white'
              }`
            }
          >
            <span className="text-lg">{icon}</span>
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Page content */}
      <main className="flex-1 min-w-0 pt-14 md:pt-0 pb-20 md:pb-0 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
