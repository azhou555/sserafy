import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { useAuthStore } from './stores/authStore';
import { useTheme } from './hooks/useTheme';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Layout } from './components/layout/Layout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Settings } from './pages/Settings';
import { Tuner } from './pages/Tuner';
import { Files } from './pages/Files';
import { Billing } from './pages/Billing';
import { Library } from './pages/Library';
import { Lessons } from './pages/Lessons';
import { Practice } from './pages/Practice';
import SessionHistory from './pages/SessionHistory';
import './App.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // Don't retry on 401 errors
        if ((error as any)?.status === 401) return false;
        return failureCount < 2;
      },
      staleTime: 5 * 60 * 1000, // 5 minutes
    },
  },
});

function App() {
  const { initializeAuth, handleOAuthCallback } = useAuthStore();
  const { isDark } = useTheme(); // Initialize theme on app startup

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const hasOAuthTokens = urlParams.has('token') && urlParams.has('refreshToken');
    
    if (hasOAuthTokens) {
      handleOAuthCallback();
    } else {
      initializeAuth();
    }
  }, [initializeAuth, handleOAuthCallback]);

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <div className="App">
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/*"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Routes>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/tuner" element={<Tuner />} />
                      <Route path="/files" element={<Files />} />
                      <Route path="/library" element={<Library />} />
                      <Route path="/lessons" element={<Lessons />} />
                      <Route path="/practice" element={<Practice />} />
                      <Route path="/history" element={<SessionHistory />} />
                      <Route path="/billing" element={<Billing />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="/" element={<Navigate to="/dashboard" replace />} />
                    </Routes>
                  </Layout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </div>
      </Router>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

export default App;