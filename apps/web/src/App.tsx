import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import { HomePage } from './pages/HomePage'
import { TunerPage } from './pages/TunerPage'
import { TabLibraryPage } from './pages/TabLibraryPage'
import { TabDetailPage } from './pages/TabDetailPage'
import { FavoritesPage } from './pages/FavoritesPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="/tuner" element={<TunerPage />} />
          <Route path="/tabs" element={<TabLibraryPage />} />
          <Route path="/tabs/:id" element={<TabDetailPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route
            path="/upload"
            element={
              <PlaceholderPage
                icon="📄"
                title="Upload Tabs"
                description="Upload MusicXML or Guitar Pro files to view them rendered in standard notation or tab. Coming soon."
              />
            }
          />
          <Route
            path="/lessons"
            element={
              <PlaceholderPage
                icon="📚"
                title="Learning Path"
                description="Structured lessons from beginner to intermediate with progress tracking."
                badge="Pro — Coming soon"
              />
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
