import React, { useState, useEffect, useCallback, useRef } from 'react'
import { TabDetail } from '../../services/tabService'
import { spotifyService, SongSuggestion } from '../../services/spotifyService'
import { soundcloudService, CoverTrack } from '../../services/soundcloudService'
import UniversalTabRenderer from '../music/UniversalTabRenderer'
import PerformanceFeedback from '../PerformanceFeedback'
import { audioProcessingService } from '../../services/audioProcessingService'
import { timingService } from '../../services/timingService'

interface EnhancedPracticeSessionProps {
  tabData: TabDetail
  practiceMode: 'free-play' | 'metronome' | 'backing-track'
  bpm?: number
  difficulty?: number
  onSessionComplete?: (sessionData: any) => void
}

export function EnhancedPracticeSession({
  tabData,
  practiceMode,
  bpm = 120,
  difficulty,
  onSessionComplete
}: EnhancedPracticeSessionProps) {
  // Practice state
  const [isRecording, setIsRecording] = useState(false)
  const [isInitialized, setIsInitialized] = useState(false)
  const [currentPosition, setCurrentPosition] = useState({ measure: 1, beat: 1 })
  const [mistakes, setMistakes] = useState<any[]>([])
  
  // Audio suggestions state
  const [spotifySuggestions, setSpotifySuggestions] = useState<SongSuggestion[]>([])
  const [soundcloudCovers, setSoundcloudCovers] = useState<CoverTrack[]>([])
  const [selectedSpotifyTrack, setSelectedSpotifyTrack] = useState<SongSuggestion | null>(null)
  const [selectedCover, setSelectedCover] = useState<CoverTrack | null>(null)
  const [audioLoadingStates, setAudioLoadingStates] = useState({
    spotify: false,
    soundcloud: false
  })
  
  // UI state
  const [activeTab, setActiveTab] = useState<'practice' | 'spotify' | 'covers'>('practice')
  const [showAudioPanel, setShowAudioPanel] = useState(false)
  
  const tabContainerRef = useRef<HTMLDivElement>(null)
  const sessionStartTime = useRef<number | null>(null)
  const spotifyPlayerRef = useRef<HTMLAudioElement | null>(null)

  // Initialize services on mount
  useEffect(() => {
    const initServices = async () => {
      try {
        await audioProcessingService.initialize()
        await timingService.initialize()
        setIsInitialized(true)
        
        // Load audio suggestions
        loadAudioSuggestions()
      } catch (error) {
        console.error('Failed to initialize services:', error)
      }
    }

    initServices()

    return () => {
      audioProcessingService.cleanup()
      timingService.cleanup()
    }
  }, [])

  // Load Spotify and SoundCloud suggestions
  const loadAudioSuggestions = useCallback(async () => {
    if (!tabData.title || !tabData.artist) return

    // Load Spotify suggestions
    if (spotifyService.isAvailable()) {
      setAudioLoadingStates(prev => ({ ...prev, spotify: true }))
      try {
        const suggestions = await spotifyService.getSongSuggestions(
          tabData.title,
          tabData.artist,
          tabData.genre
        )
        setSpotifySuggestions(suggestions)
      } catch (error) {
        console.error('Failed to load Spotify suggestions:', error)
      } finally {
        setAudioLoadingStates(prev => ({ ...prev, spotify: false }))
      }
    }

    // Load SoundCloud covers
    if (soundcloudService.isAvailable()) {
      setAudioLoadingStates(prev => ({ ...prev, soundcloud: true }))
      try {
        const covers = await soundcloudService.findGuitarCovers(
          tabData.title,
          tabData.artist,
          {
            includeAcoustic: true,
            includeElectric: true,
            includeTutorials: true,
            maxResults: 15
          }
        )
        setSoundcloudCovers(covers)
      } catch (error) {
        console.error('Failed to load SoundCloud covers:', error)
      } finally {
        setAudioLoadingStates(prev => ({ ...prev, soundcloud: false }))
      }
    }
  }, [tabData.title, tabData.artist, tabData.genre])

  // Start practice session
  const startPractice = useCallback(async () => {
    if (!isInitialized) return

    try {
      await audioProcessingService.startListening()
      setIsRecording(true)
      sessionStartTime.current = Date.now()
      
      // Start timing service with current BPM
      const config = {
        bpm,
        timeSignature: [4, 4] as [number, number],
        startTime: 0,
        metronomeEnabled: practiceMode === 'metronome'
      }
      
      timingService.startSession(config, [])
    } catch (error) {
      console.error('Failed to start practice:', error)
    }
  }, [isInitialized, bpm, practiceMode])

  // Stop practice session
  const stopPractice = useCallback(async () => {
    if (!isRecording) return

    try {
      audioProcessingService.stopListening()
      const session = timingService.endSession()
      const summary = timingService.generateSessionSummary()
      
      setIsRecording(false)
      
      if (summary && onSessionComplete) {
        onSessionComplete({
          ...summary,
          tabTitle: tabData.title,
          tabArtist: tabData.artist,
          practiceMode,
          bpm,
          difficulty
        })
      }
    } catch (error) {
      console.error('Failed to stop practice:', error)
    }
  }, [isRecording, tabData, practiceMode, bpm, difficulty, onSessionComplete])

  // Handle Spotify track selection
  const handleSpotifyTrackSelect = useCallback((suggestion: SongSuggestion) => {
    setSelectedSpotifyTrack(suggestion)
    
    // Create audio element for preview
    if (suggestion.spotifyTrack.preview_url && spotifyPlayerRef.current) {
      spotifyPlayerRef.current.src = suggestion.spotifyTrack.preview_url
      spotifyPlayerRef.current.load()
    }
  }, [])

  // Handle SoundCloud cover selection
  const handleCoverSelect = useCallback(async (cover: CoverTrack) => {
    setSelectedCover(cover)
    
    // Get stream URL for playback
    try {
      const streamUrl = await soundcloudService.getStreamUrl(cover.soundcloudTrack.id)
      if (streamUrl) {
        // Note: SoundCloud requires special handling for web playback
        console.log('SoundCloud stream URL:', streamUrl)
      }
    } catch (error) {
      console.error('Failed to get SoundCloud stream:', error)
    }
  }, [])

  // Render Spotify suggestions panel
  const renderSpotifyPanel = () => (
    <div className="audio-panel">
      <div className="panel-header">
        <h3>🎵 Listen on Spotify</h3>
        <p>Official recordings and similar tracks</p>
      </div>
      
      {audioLoadingStates.spotify ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <span>Finding tracks...</span>
        </div>
      ) : (
        <div className="suggestions-list">
          {spotifySuggestions.map((suggestion, index) => (
            <div
              key={suggestion.spotifyTrack.id}
              className={`suggestion-item ${selectedSpotifyTrack?.spotifyTrack.id === suggestion.spotifyTrack.id ? 'selected' : ''}`}
              onClick={() => handleSpotifyTrackSelect(suggestion)}
            >
              <div className="track-info">
                <div className="track-image">
                  {suggestion.spotifyTrack.album.images[2] && (
                    <img
                      src={suggestion.spotifyTrack.album.images[2].url}
                      alt={suggestion.spotifyTrack.album.name}
                    />
                  )}
                </div>
                <div className="track-details">
                  <h4>{suggestion.spotifyTrack.name}</h4>
                  <p>{suggestion.spotifyTrack.artists.map(a => a.name).join(', ')}</p>
                  <div className="track-meta">
                    <span className="match-reason">{suggestion.matchReason.replace('_', ' ')}</span>
                    <span className="confidence">{Math.round(suggestion.confidence * 100)}% match</span>
                  </div>
                </div>
                <div className="track-actions">
                  {suggestion.spotifyTrack.preview_url && (
                    <button className="preview-button" title="Preview">
                      ▶️
                    </button>
                  )}
                  <a
                    href={suggestion.spotifyTrack.external_urls.spotify}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="spotify-link"
                    title="Open in Spotify"
                  >
                    🎧
                  </a>
                </div>
              </div>
            </div>
          ))}
          
          {spotifySuggestions.length === 0 && !audioLoadingStates.spotify && (
            <div className="empty-state">
              <p>No Spotify tracks found</p>
              <span>Try searching manually in Spotify</span>
            </div>
          )}
        </div>
      )}
    </div>
  )

  // Render SoundCloud covers panel
  const renderSoundCloudPanel = () => (
    <div className="audio-panel">
      <div className="panel-header">
        <h3>🎸 Guitar Covers & Tutorials</h3>
        <p>Learn from other guitarists</p>
      </div>
      
      {audioLoadingStates.soundcloud ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <span>Finding covers...</span>
        </div>
      ) : (
        <div className="covers-list">
          {soundcloudCovers.map((cover, index) => (
            <div
              key={cover.soundcloudTrack.id}
              className={`cover-item ${selectedCover?.soundcloudTrack.id === cover.soundcloudTrack.id ? 'selected' : ''}`}
              onClick={() => handleCoverSelect(cover)}
            >
              <div className="cover-info">
                <div className="cover-image">
                  {cover.soundcloudTrack.artwork_url && (
                    <img
                      src={cover.soundcloudTrack.artwork_url}
                      alt={cover.soundcloudTrack.title}
                    />
                  )}
                </div>
                <div className="cover-details">
                  <h4>{cover.soundcloudTrack.title}</h4>
                  <p>by {cover.soundcloudTrack.user.username}</p>
                  <div className="cover-meta">
                    <span className={`cover-type ${cover.coverType}`}>{cover.coverType}</span>
                    {cover.difficulty && (
                      <span className={`difficulty ${cover.difficulty}`}>{cover.difficulty}</span>
                    )}
                    <span className="plays">{cover.soundcloudTrack.playback_count.toLocaleString()} plays</span>
                  </div>
                </div>
                <div className="cover-actions">
                  <a
                    href={cover.soundcloudTrack.permalink_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="soundcloud-link"
                    title="Open in SoundCloud"
                  >
                    🎵
                  </a>
                </div>
              </div>
            </div>
          ))}
          
          {soundcloudCovers.length === 0 && !audioLoadingStates.soundcloud && (
            <div className="empty-state">
              <p>No guitar covers found</p>
              <span>Try searching manually in SoundCloud</span>
            </div>
          )}
        </div>
      )}
    </div>
  )

  return (
    <div className="enhanced-practice-session">
      {/* Tab Display */}
      <div className="practice-main" ref={tabContainerRef}>
        <UniversalTabRenderer
          tabData={tabData}
          showCursor={isRecording}
          currentPosition={currentPosition}
          onPositionChange={setCurrentPosition}
          practiceMode={true}
          className="practice-tab-renderer"
        />
        
        {/* Performance Feedback Overlay */}
        <PerformanceFeedback
          isRecording={isRecording}
          mistakes={mistakes}
          timingAnalyses={[]}
          tabContainerRef={tabContainerRef}
          currentMeasure={currentPosition.measure}
          currentBeat={currentPosition.beat}
        />
      </div>

      {/* Practice Controls */}
      <div className="practice-controls">
        <div className="primary-controls">
          {!isRecording ? (
            <button
              onClick={startPractice}
              disabled={!isInitialized}
              className="start-button"
            >
              {isInitialized ? '🎵 Start Practice' : 'Initializing...'}
            </button>
          ) : (
            <button onClick={stopPractice} className="stop-button">
              ⏹️ Stop Practice
            </button>
          )}
          
          <button
            onClick={() => setShowAudioPanel(!showAudioPanel)}
            className={`audio-toggle ${showAudioPanel ? 'active' : ''}`}
          >
            🎧 Audio References
          </button>
        </div>

        <div className="practice-info">
          <span>Mode: {practiceMode.replace('-', ' ')}</span>
          <span>BPM: {bpm}</span>
          <span>Position: {currentPosition.measure}:{currentPosition.beat}</span>
        </div>
      </div>

      {/* Audio References Panel */}
      {showAudioPanel && (
        <div className="audio-references-panel">
          <div className="panel-tabs">
            <button
              className={`tab-button ${activeTab === 'spotify' ? 'active' : ''}`}
              onClick={() => setActiveTab('spotify')}
            >
              Spotify
            </button>
            <button
              className={`tab-button ${activeTab === 'covers' ? 'active' : ''}`}
              onClick={() => setActiveTab('covers')}
            >
              Guitar Covers
            </button>
          </div>

          <div className="panel-content">
            {activeTab === 'spotify' && renderSpotifyPanel()}
            {activeTab === 'covers' && renderSoundCloudPanel()}
          </div>
        </div>
      )}

      {/* Hidden audio element for Spotify previews */}
      <audio ref={spotifyPlayerRef} controls style={{ display: 'none' }} />

      <style>{`
        .enhanced-practice-session {
          display: flex;
          flex-direction: column;
          gap: 20px;
          max-width: 100%;
          margin: 0 auto;
        }

        .practice-main {
          position: relative;
          background: white;
          border-radius: 12px;
          overflow: hidden;
        }

        .practice-controls {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px;
          background: #f8f9fa;
          border-radius: 8px;
        }

        .primary-controls {
          display: flex;
          gap: 12px;
        }

        .start-button, .stop-button {
          padding: 12px 24px;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .start-button {
          background: #22c55e;
          color: white;
        }

        .start-button:hover:not(:disabled) {
          background: #16a34a;
        }

        .start-button:disabled {
          background: #d1d5db;
          cursor: not-allowed;
        }

        .stop-button {
          background: #ef4444;
          color: white;
        }

        .stop-button:hover {
          background: #dc2626;
        }

        .audio-toggle {
          padding: 12px 16px;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .audio-toggle:hover {
          border-color: #3b82f6;
        }

        .audio-toggle.active {
          background: #3b82f6;
          color: white;
          border-color: #3b82f6;
        }

        .practice-info {
          display: flex;
          gap: 20px;
          font-size: 14px;
          color: #6b7280;
        }

        .audio-references-panel {
          background: white;
          border: 1px solid #e5e7eb;
          border-radius: 12px;
          overflow: hidden;
        }

        .panel-tabs {
          display: flex;
          border-bottom: 1px solid #e5e7eb;
        }

        .tab-button {
          flex: 1;
          padding: 12px 16px;
          border: none;
          background: #f9fafb;
          cursor: pointer;
          transition: all 0.2s;
        }

        .tab-button:hover {
          background: #f3f4f6;
        }

        .tab-button.active {
          background: white;
          border-bottom: 2px solid #3b82f6;
        }

        .panel-content {
          padding: 20px;
        }

        .audio-panel .panel-header h3 {
          margin: 0 0 4px 0;
          font-size: 18px;
          font-weight: 600;
        }

        .audio-panel .panel-header p {
          margin: 0 0 20px 0;
          color: #6b7280;
          font-size: 14px;
        }

        .loading-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 40px;
          color: #6b7280;
        }

        .spinner {
          width: 20px;
          height: 20px;
          border: 2px solid #f3f4f6;
          border-top: 2px solid #3b82f6;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .suggestions-list, .covers-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
          max-height: 400px;
          overflow-y: auto;
        }

        .suggestion-item, .cover-item {
          padding: 12px;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .suggestion-item:hover, .cover-item:hover {
          border-color: #3b82f6;
          background: #f8faff;
        }

        .suggestion-item.selected, .cover-item.selected {
          border-color: #3b82f6;
          background: #eff6ff;
        }

        .track-info, .cover-info {
          display: flex;
          gap: 12px;
          align-items: center;
        }

        .track-image, .cover-image {
          width: 48px;
          height: 48px;
          border-radius: 6px;
          overflow: hidden;
          background: #f3f4f6;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .track-image img, .cover-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .track-details, .cover-details {
          flex: 1;
        }

        .track-details h4, .cover-details h4 {
          margin: 0 0 4px 0;
          font-size: 14px;
          font-weight: 600;
        }

        .track-details p, .cover-details p {
          margin: 0 0 8px 0;
          color: #6b7280;
          font-size: 13px;
        }

        .track-meta, .cover-meta {
          display: flex;
          gap: 8px;
          font-size: 11px;
        }

        .match-reason, .cover-type {
          background: #e0e7ff;
          color: #3730a3;
          padding: 2px 6px;
          border-radius: 3px;
          text-transform: capitalize;
        }

        .cover-type.tutorial {
          background: #fef3c7;
          color: #92400e;
        }

        .cover-type.acoustic {
          background: #ecfdf5;
          color: #065f46;
        }

        .difficulty.beginner {
          background: #dcfce7;
          color: #166534;
        }

        .difficulty.intermediate {
          background: #fef3c7;
          color: #92400e;
        }

        .difficulty.advanced {
          background: #fee2e2;
          color: #991b1b;
        }

        .confidence, .plays {
          color: #6b7280;
          font-weight: 500;
        }

        .track-actions, .cover-actions {
          display: flex;
          gap: 8px;
        }

        .preview-button, .spotify-link, .soundcloud-link {
          width: 32px;
          height: 32px;
          border: 1px solid #d1d5db;
          background: white;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          cursor: pointer;
          transition: all 0.2s;
        }

        .preview-button:hover, .spotify-link:hover, .soundcloud-link:hover {
          border-color: #3b82f6;
          background: #f8faff;
        }

        .empty-state {
          text-align: center;
          padding: 40px;
          color: #6b7280;
        }

        .empty-state p {
          margin: 0 0 4px 0;
          font-weight: 500;
        }

        .empty-state span {
          font-size: 14px;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        /* Responsive design */
        @media (max-width: 768px) {
          .practice-controls {
            flex-direction: column;
            gap: 12px;
            align-items: stretch;
          }

          .practice-info {
            justify-content: space-around;
          }

          .track-info, .cover-info {
            flex-direction: column;
            text-align: center;
          }

          .track-details, .cover-details {
            order: -1;
          }
        }
      `}</style>
    </div>
  )
}

export default EnhancedPracticeSession