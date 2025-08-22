import React, { useState, useEffect } from 'react';
import { sessionService, PlaybackSessionData, SessionsQuery, SessionSummary } from '../services/sessionService';
import { formatDuration, formatDate } from '../utils/formatters';

export const SessionHistory: React.FC = () => {
  const [sessions, setSessions] = useState<PlaybackSessionData[]>([]);
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState<SessionsQuery>({
    limit: 10,
    sortBy: 'createdAt',
    sortOrder: 'desc'
  });

  useEffect(() => {
    loadData();
  }, [currentPage, filters]);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Load sessions and summary in parallel
      const [sessionsResult, summaryData] = await Promise.all([
        sessionService.getUserSessions({ ...filters, page: currentPage }),
        sessionService.getSessionStats()
      ]);

      setSessions(sessionsResult.data);
      setTotalPages(sessionsResult.pagination.totalPages);
      setSummary(summaryData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session data');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilters: Partial<SessionsQuery>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setCurrentPage(1); // Reset to first page when filters change
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this session?')) {
      return;
    }

    try {
      await sessionService.deleteSession(sessionId);
      await loadData(); // Reload data after deletion
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete session');
    }
  };

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 0.9) return 'text-green-600';
    if (accuracy >= 0.8) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getAccuracyBadgeColor = (accuracy: number): string => {
    if (accuracy >= 0.9) return 'bg-green-100 text-green-800';
    if (accuracy >= 0.8) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getTrendIcon = (trend: string): string => {
    switch (trend) {
      case 'improving': return '📈';
      case 'declining': return '📉';
      case 'stable': return '📊';
      default: return '📊';
    }
  };

  if (loading && sessions.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading session history...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Practice History</h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            Track your progress and review past performances
          </p>
        </div>

        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            <div className="flex items-start space-x-3">
              <div className="text-red-500 text-xl">⚠️</div>
              <div>
                <h4 className="font-medium">Unable to Load Session History</h4>
                <p className="mt-1 text-sm">{error}</p>
                {error.includes('Authentication required') && (
                  <div className="mt-3">
                    <a
                      href="/auth/login"
                      className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    >
                      Sign In
                    </a>
                  </div>
                )}
                {error.includes('paid subscription') && (
                  <div className="mt-3">
                    <a
                      href="/billing"
                      className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-medium rounded-md text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500"
                    >
                      Upgrade to Premium
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Summary Statistics */}
        {summary && !error && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="text-2xl">🎵</div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Total Sessions</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">{summary.totalSessions}</p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="text-2xl">🎯</div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Average Accuracy</p>
                  <p className={`text-2xl font-bold ${getAccuracyColor(summary.avgAccuracy)}`}>
                    {Math.round(summary.avgAccuracy * 100)}%
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="text-2xl">⏱️</div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Practice Time</p>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatDuration(summary.totalPracticeTime)}
                  </p>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center">
                <div className="flex-shrink-0">
                  <div className="text-2xl">{getTrendIcon(summary.improvementTrend)}</div>
                </div>
                <div className="ml-4">
                  <p className="text-sm font-medium text-gray-500 dark:text-gray-400">Progress</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white capitalize">
                    {summary.improvementTrend}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filters */}
        {!error && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow mb-6 p-6">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">Filter Sessions</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Practice Mode
              </label>
              <select
                value={filters.practiceMode || ''}
                onChange={(e) => handleFilterChange({ 
                  practiceMode: e.target.value as any || undefined 
                })}
                className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="">All Modes</option>
                <option value="free-play">Free Play</option>
                <option value="metronome">Metronome</option>
                <option value="backing-track">Backing Track</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Min Accuracy
              </label>
              <select
                value={filters.minAccuracy || ''}
                onChange={(e) => handleFilterChange({ 
                  minAccuracy: e.target.value ? parseFloat(e.target.value) : undefined 
                })}
                className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="">Any Accuracy</option>
                <option value="0.9">90%+</option>
                <option value="0.8">80%+</option>
                <option value="0.7">70%+</option>
                <option value="0.6">60%+</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Sort By
              </label>
              <select
                value={filters.sortBy || 'createdAt'}
                onChange={(e) => handleFilterChange({ 
                  sortBy: e.target.value as any
                })}
                className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="createdAt">Date</option>
                <option value="accuracy">Accuracy</option>
                <option value="sessionDuration">Duration</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Order
              </label>
              <select
                value={filters.sortOrder || 'desc'}
                onChange={(e) => handleFilterChange({ 
                  sortOrder: e.target.value as any
                })}
                className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
              >
                <option value="desc">Newest First</option>
                <option value="asc">Oldest First</option>
              </select>
            </div>
          </div>
        </div>
        )}

        {/* Sessions List */}
        {!error && (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">Recent Sessions</h3>
          </div>

          {sessions.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-4xl mb-4">🎸</div>
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No sessions yet</h3>
              <p className="text-gray-500 dark:text-gray-400">
                Start practicing to see your performance history here!
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {sessions.map((session) => (
                <div key={session.id} className="p-6 hover:bg-gray-50 dark:hover:bg-gray-700">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h4 className="text-lg font-medium text-gray-900 dark:text-white">
                          {session.tabTitle}
                        </h4>
                        <span className="text-gray-500 dark:text-gray-400">by {session.tabArtist}</span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getAccuracyBadgeColor(session.accuracy)}`}>
                          {Math.round(session.accuracy * 100)}%
                        </span>
                      </div>
                      
                      <div className="mt-2 flex items-center space-x-4 text-sm text-gray-500 dark:text-gray-400">
                        <span>📅 {formatDate(session.createdAt!)}</span>
                        <span>⏱️ {formatDuration(session.sessionDuration)}</span>
                        <span>🎵 {session.practiceMode}</span>
                        {session.bpm && <span>🥁 {session.bpm} BPM</span>}
                        <span>🎯 {session.timingCategory}</span>
                      </div>

                      <div className="mt-2 flex items-center space-x-4 text-sm">
                        <span className="text-green-600">✓ {session.correctNotes} correct</span>
                        <span className="text-red-600">✗ {session.incorrectNotes} incorrect</span>
                        {session.missedNotes > 0 && (
                          <span className="text-gray-600">— {session.missedNotes} missed</span>
                        )}
                      </div>

                      {session.mistakeTimestamps.length > 0 && (
                        <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                          {session.mistakeTimestamps.length} mistake{session.mistakeTimestamps.length !== 1 ? 's' : ''} recorded
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => {/* TODO: Navigate to session detail */}}
                        className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 transition-colors"
                      >
                        View Details
                      </button>
                      <button
                        onClick={() => handleDeleteSession(session.id!)}
                        className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Pagination */}
        {!error && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between">
            <div className="text-sm text-gray-700 dark:text-gray-300">
              Page {currentPage} of {totalPages}
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                className="px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-2 text-sm bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SessionHistory;