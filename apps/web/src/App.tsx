import { useState } from 'react'

function App() {
  const [dark, setDark] = useState(false)

  return (
    <div className={dark ? 'dark' : ''}>
      <div className="min-h-screen bg-brown-50 dark:bg-brown-900 transition-colors">
        <header className="bg-brown-800 dark:bg-brown-900 shadow">
          <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
            <h1 className="text-2xl font-bold text-brown-50">Guitar World</h1>
            <button
              onClick={() => setDark(!dark)}
              className="px-3 py-1 rounded bg-brown-600 text-brown-50 hover:bg-brown-500 text-sm transition-colors"
            >
              {dark ? 'Light' : 'Dark'} Mode
            </button>
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 py-16 text-center">
          <h2 className="text-4xl font-bold text-brown-900 dark:text-brown-100 mb-4">
            Hello, Guitarists!
          </h2>
          <p className="text-lg text-brown-700 dark:text-brown-300 max-w-xl mx-auto">
            Welcome to Guitar World — your journey to mastering guitar starts here.
          </p>

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-6">
            {['Tuner', 'Upload Tabs', 'Learning Path'].map((tile) => (
              <div
                key={tile}
                className="rounded-xl bg-white dark:bg-brown-800 shadow p-6 cursor-pointer hover:shadow-md transition-shadow"
              >
                <p className="text-brown-800 dark:text-brown-100 font-semibold text-lg">{tile}</p>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  )
}

export default App
