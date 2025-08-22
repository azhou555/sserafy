import { useState, useEffect } from 'react';
import { PaidGate } from '../components/billing/PaidGate';
import PerformanceTracker from '../components/PerformanceTracker';
import EnhancedPracticeSession from '../components/practice/EnhancedPracticeSession';
import PracticeSessionWithFeedback from '../components/practice/PracticeSessionWithFeedback';
import { useNavigate } from 'react-router-dom';
import { tabService, TabDetail } from '../services/tabService';
import { FileService } from '../services/fileService';
import { unifiedTabService } from '../services/unifiedTabService';

// Demo tab content for practice
const getDemoTabContent = (demoId: string): string => {
  const demoTabs: Record<string, string> = {
    'demo-1': `// Smoke on the Water - Deep Purple
// Beginner-friendly riff

\\title "Smoke on the Water"
\\artist "Deep Purple"
\\tuning E A D G B E

// Main riff (repeat)
{
  3.3{d} 5.3{d} 6.3{d} 3.3{d} 5.3{d} 6.3{h} 3.3{d} 5.3{d} 3.3{d}
}`,
    
    'demo-2': `// Wonderwall - Oasis
// Popular chord progression

\\title "Wonderwall"
\\artist "Oasis"
\\tuning E A D G B E

// Intro chords
{
  (3.2 4.2 5.2){d} (3.2 4.2 5.2){d} (0.3 2.4 2.5){d} (0.3 2.4 2.5){d}
}`
  };
  
  return demoTabs[demoId] || `// Demo tab content for ${demoId}
\\title "Demo Tab"
\\artist "Demo Artist"
{
  0.1{q} 1.1{q} 2.1{q} 3.1{q}
}`;
};

export const Practice = () => {
  const [selectedSong, setSelectedSong] = useState<string | null>(null);
  const [selectedTab, setSelectedTab] = useState<TabDetail | null>(null);
  const [practiceMode, setPracticeMode] = useState<'free-play' | 'metronome' | 'backing-track'>('metronome');
  const [bpm, setBpm] = useState(120);
  const [loading, setLoading] = useState(false);
  const [availableSongs, setAvailableSongs] = useState<any[]>([]);
  const [useEnhancedSession, setUseEnhancedSession] = useState(false);
  const [useFeedbackSession, setUseFeedbackSession] = useState(true);
  const navigate = useNavigate();

  // Load available songs from multiple sources
  useEffect(() => {
    const loadAvailableSongs = async () => {
      setLoading(true);
      try {
        // Get user's uploaded files
        const userFiles = await FileService.listFiles();
        
        // Get user's favorite tabs  
        const favoriteTabsResponse = await tabService.getFavorites();
        
        // Get some local tabs for demo
        const localTabsResponse = await tabService.searchTabs({ 
          query: '', 
          provider: 'local', 
          limit: 10 
        });

        const songs = [
          // User uploaded files
          ...userFiles.map(file => ({
            id: `file-${file.id}`,
            title: file.originalName.replace(/\.[^/.]+$/, ""), // Remove extension
            artist: 'Your Upload',
            difficulty: 2,
            fileId: file.id,
            source: 'upload'
          })),
          
          // Favorite tabs
          ...favoriteTabsResponse.map(fav => ({
            id: `fav-${fav.id}`,
            title: fav.title,
            artist: fav.artist,
            difficulty: fav.difficulty || 2,
            externalTabId: fav.externalId,
            provider: fav.provider,
            source: 'favorite'
          })),
          
          // Local tabs for discovery
          ...localTabsResponse.tabs.map(tab => ({
            id: `local-${tab.id}`,
            title: tab.title,
            artist: tab.artist,
            difficulty: tab.difficulty || 2,
            externalTabId: tab.id,
            provider: 'local',
            source: 'local'
          }))
        ];

        setAvailableSongs(songs);
      } catch (error) {
        console.error('Failed to load available songs:', error);
        // Fall back to demo data
        setAvailableSongs([
          {
            id: 'demo-1',
            title: 'Smoke on the Water',
            artist: 'Deep Purple',
            difficulty: 2,
            externalTabId: 'demo-1',
            provider: 'local',
            source: 'demo'
          },
          {
            id: 'demo-2', 
            title: 'Wonderwall',
            artist: 'Oasis',
            difficulty: 3,
            externalTabId: 'demo-2',
            provider: 'local',
            source: 'demo'
          }
        ]);
      } finally {
        setLoading(false);
      }
    };

    loadAvailableSongs();
  }, []);

  // Load selected tab data
  useEffect(() => {
    const loadTabData = async () => {
      if (!selectedSong) {
        setSelectedTab(null);
        return;
      }

      const songData = availableSongs.find(s => s.id === selectedSong);
      if (!songData) return;

      setLoading(true);
      try {
        let tabDetail: TabDetail | null = null;

        if (songData.fileId) {
          // Load from uploaded file
          const file = await FileService.getFile(songData.fileId);
          if (file) {
            tabDetail = {
              id: songData.id,
              title: songData.title,
              artist: songData.artist,
              difficulty: songData.difficulty,
              tabType: 'tab',
              sourceUrl: file.downloadUrl,
              provider: 'upload',
              content: undefined, // Will be loaded by renderer
              notation: file.fileType === 'musicxml' ? 'musicxml' : 'alphatab'
            };
          }
        } else if (songData.externalTabId && songData.provider) {
          // Handle demo tabs differently
          if (songData.source === 'demo') {
            // Create demo tab data
            tabDetail = {
              id: songData.id,
              title: songData.title,
              artist: songData.artist,
              difficulty: songData.difficulty,
              tabType: 'tab',
              sourceUrl: '',
              provider: 'demo',
              content: getDemoTabContent(songData.externalTabId),
              notation: 'alphatab'
            };
          } else {
            // Load from actual tab provider
            try {
              const response = await tabService.getTabDetail(songData.externalTabId, songData.provider);
              tabDetail = response.data || response;
            } catch (error) {
              console.error('Failed to load tab detail:', error);
              // Create a fallback tab detail
              tabDetail = {
                id: songData.id,
                title: songData.title,
                artist: songData.artist,
                difficulty: songData.difficulty,
                tabType: 'tab',
                sourceUrl: '',
                provider: songData.provider,
                content: `// ${songData.title} - ${songData.artist}
// Tab content not available
{
  0.1{q} 2.1{q} 0.2{q} 2.2{q}
}`,
                notation: 'alphatab'
              };
            }
          }
        }

        setSelectedTab(tabDetail);
      } catch (error) {
        console.error('Failed to load tab data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadTabData();
  }, [selectedSong, availableSongs]);

  const selectedSongData = availableSongs.find(s => s.id === selectedSong);

  return (
    <PaidGate feature="advanced playback tools and practice features">
      <div className="max-w-6xl mx-auto p-6">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold">Practice Tools</h1>
          <button
            onClick={() => navigate('/history')}
            className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700"
          >
            📊 View History
          </button>
        </div>

        {!selectedTab ? (
          <>
            {/* Song Selection */}
            <div className="mb-8 bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-center mb-4">
                <div>
                  <h2 className="text-xl font-semibold">Choose a Song to Practice</h2>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                    From your uploaded files, favorites, and local tabs
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => navigate('/library')}
                    className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 text-sm flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l6-3v13M9 9h6" />
                    </svg>
                    Browse Tab Library
                  </button>
                  <button
                    onClick={() => navigate('/files')}
                    className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 text-sm flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                    Upload Files
                  </button>
                </div>
              </div>

              {loading ? (
                <div className="flex justify-center items-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600 dark:text-gray-400">Loading songs...</span>
                </div>
              ) : availableSongs.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-400 mb-4">
                    <svg className="w-16 h-16 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 19V6l6-3v13M9 9h6" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">No songs available</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-4">
                    Upload your own files or browse the tab library to get started
                  </p>
                  <div className="flex justify-center gap-4">
                    <button
                      onClick={() => navigate('/files')}
                      className="bg-blue-600 text-white px-6 py-2 rounded-md hover:bg-blue-700"
                    >
                      Upload Files
                    </button>
                    <button
                      onClick={() => navigate('/library')}
                      className="bg-gray-600 text-white px-6 py-2 rounded-md hover:bg-gray-700"
                    >
                      Browse Library
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {availableSongs.map((song) => (
                    <div
                      key={song.id}
                      className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:border-blue-500 cursor-pointer transition-colors"
                      onClick={() => setSelectedSong(song.id)}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="font-semibold">{song.title}</h3>
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          song.source === 'upload' ? 'bg-green-100 text-green-800' :
                          song.source === 'favorite' ? 'bg-blue-100 text-blue-800' :
                          song.source === 'local' ? 'bg-purple-100 text-purple-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {song.source}
                        </span>
                      </div>
                      <p className="text-gray-600 dark:text-gray-400 text-sm mb-2">by {song.artist}</p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <span className="text-sm text-gray-500 mr-2">Difficulty:</span>
                          <div className="flex">
                            {Array.from({ length: 5 }, (_, i) => (
                              <div
                                key={i}
                                className={`w-2 h-2 rounded-full mr-1 ${
                                  i < song.difficulty 
                                    ? 'bg-yellow-400' 
                                    : 'bg-gray-300 dark:bg-gray-600'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        {song.provider && (
                          <span className="text-xs text-gray-500">{song.provider}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Features Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h2 className="text-xl font-semibold mb-4">Real-time Feedback</h2>
                <p className="text-gray-600 dark:text-gray-400 mb-4">
                  Get instant feedback on your playing with our AI-powered analysis.
                </p>
                <div className="space-y-2">
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                    <span className="text-sm">Pitch accuracy detection</span>
                  </div>
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                    <span className="text-sm">Timing analysis</span>
                  </div>
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-green-500 rounded-full mr-2"></span>
                    <span className="text-sm">Progress tracking</span>
                  </div>
                </div>
              </div>
              
              <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
                <h2 className="text-xl font-semibold mb-4">Session Analytics</h2>
                <p className="text-gray-600 dark:text-gray-400 mb-4">
                  Track your progress with detailed performance metrics.
                </p>
                <div className="space-y-2">
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                    <span className="text-sm">Accuracy percentage</span>
                  </div>
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                    <span className="text-sm">Mistake identification</span>
                  </div>
                  <div className="flex items-center">
                    <span className="w-3 h-3 bg-blue-500 rounded-full mr-2"></span>
                    <span className="text-sm">Session history</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Practice Configuration */}
            <div className="mb-6 bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold">Practice Settings</h2>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={useFeedbackSession}
                      onChange={(e) => setUseFeedbackSession(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    Real-time Feedback (AI pitch detection)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={useEnhancedSession}
                      onChange={(e) => setUseEnhancedSession(e.target.checked)}
                      className="rounded border-gray-300"
                    />
                    Audio References (Spotify/SoundCloud)
                  </label>
                  <button
                    onClick={() => {
                      setSelectedSong(null)
                      setSelectedTab(null)
                    }}
                    className="text-gray-600 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    ← Back to Song Selection
                  </button>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2">Practice Mode</label>
                  <select
                    value={practiceMode}
                    onChange={(e) => setPracticeMode(e.target.value as any)}
                    className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700"
                  >
                    <option value="free-play">Free Play</option>
                    <option value="metronome">With Metronome</option>
                    <option value="backing-track">Backing Track</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Tempo (BPM)</label>
                  <input
                    type="number"
                    value={bpm}
                    onChange={(e) => setBpm(parseInt(e.target.value))}
                    min="60"
                    max="200"
                    className="w-full rounded-md border-gray-300 dark:border-gray-600 shadow-sm focus:border-blue-500 focus:ring-blue-500 dark:bg-gray-700"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Difficulty</label>
                  <div className="flex items-center mt-2">
                    {Array.from({ length: 5 }, (_, i) => (
                      <div
                        key={i}
                        className={`w-4 h-4 rounded-full mr-1 ${
                          i < (selectedTab?.difficulty || 1)
                            ? 'bg-yellow-400' 
                            : 'bg-gray-300 dark:bg-gray-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Tab Source</label>
                  <div className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                    {selectedTab?.provider || 'Unknown'}
                  </div>
                </div>
              </div>
              
              {loading && (
                <div className="flex justify-center items-center py-4 mt-4">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600 dark:text-gray-400">Loading tab...</span>
                </div>
              )}
            </div>

            {/* Practice Session Component */}
            {selectedTab && !loading && (
              useFeedbackSession ? (
                <PracticeSessionWithFeedback
                  tabData={selectedTab}
                />
              ) : useEnhancedSession ? (
                <EnhancedPracticeSession
                  tabData={selectedTab}
                  practiceMode={practiceMode}
                  bpm={bpm}
                  difficulty={selectedTab.difficulty}
                  onSessionComplete={(sessionData) => {
                    console.log('Session completed:', sessionData)
                    // Handle session completion (save to API, show summary, etc.)
                  }}
                />
              ) : (
                <PerformanceTracker
                  tabData={{
                    title: selectedTab.title,
                    artist: selectedTab.artist,
                    fileId: selectedSongData?.fileId,
                    externalTabId: selectedSongData?.externalTabId,
                    provider: selectedTab.provider,
                  }}
                  practiceMode={practiceMode}
                  bpm={bpm}
                  difficulty={selectedTab.difficulty}
                />
              )
            )}
          </>
        )}
      </div>
    </PaidGate>
  );
};