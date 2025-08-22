import React, { useState, useCallback, useRef, useEffect } from 'react'
import { TabDetail } from '../../services/tabService'
import UniversalTabRenderer from '../music/UniversalTabRenderer'
import RealTimeFeedback from './RealTimeFeedback'
import { spotifyService } from '../../services/spotifyService'
import { soundcloudService } from '../../services/soundcloudService'

interface PracticeSessionWithFeedbackProps {
  tabData: TabDetail
  className?: string
}

interface PracticeState {
  isActive: boolean
  isPlaying: boolean
  isPaused: boolean
  bpm: number
  currentPosition: { measure: number; beat: number }
  accuracy: number
  totalNotes: number
  correctNotes: number
  sessionStartTime?: number
}

interface PracticeSettings {
  showFeedback: boolean
  showSpotify: boolean
  showSoundCloud: boolean
  metronomeEnabled: boolean
  feedbackSensitivity: 'strict' | 'normal' | 'relaxed'
  targetAccuracy: number
}

const PracticeSessionWithFeedback: React.FC<PracticeSessionWithFeedbackProps> = ({
  tabData,
  className = ''
}) => {
  const [practiceState, setPracticeState] = useState<PracticeState>({
    isActive: false,
    isPlaying: false,
    isPaused: false,
    bpm: 120,
    currentPosition: { measure: 1, beat: 1 },
    accuracy: 0,
    totalNotes: 0,
    correctNotes: 0
  })

  const [settings, setSettings] = useState<PracticeSettings>({
    showFeedback: true,
    showSpotify: true,
    showSoundCloud: true,
    metronomeEnabled: false,
    feedbackSensitivity: 'normal',
    targetAccuracy: 80
  })

  const [spotifySuggestions, setSpotifySuggestions] = useState<any[]>([])
  const [soundcloudTracks, setSoundcloudTracks] = useState<any[]>([])
  const [loadingAudio, setLoadingAudio] = useState(false)
  const [sessionStats, setSessionStats] = useState<{
    duration: number
    averageAccuracy: number
    notesPlayed: number
    practiceTime: string
  } | null>(null)

  const practiceTimerRef = useRef<NodeJS.Timeout | null>(null)
  const accuracyHistoryRef = useRef<number[]>([])

  // Load audio suggestions when tab data changes
  useEffect(() => {
    if (tabData && (settings.showSpotify || settings.showSoundCloud)) {
      loadAudioSuggestions()
    }
  }, [tabData, settings.showSpotify, settings.showSoundCloud])

  const loadAudioSuggestions = async () => {
    setLoadingAudio(true)
    try {
      const promises = []

      if (settings.showSpotify && spotifyService.isAvailable()) {
        promises.push(
          spotifyService.getSongSuggestions(
            tabData.title,
            tabData.artist,
            undefined // genre
          )
        )
      } else {
        promises.push(Promise.resolve([]))
      }

      if (settings.showSoundCloud && soundcloudService.isAvailable()) {
        promises.push(
          soundcloudService.findGuitarCovers(tabData.title, tabData.artist, {
            includeAcoustic: true,
            includeElectric: true,
            includeTutorials: true,
            maxResults: 5
          })
        )
      } else {
        promises.push(Promise.resolve([]))
      }

      const [spotify, soundcloud] = await Promise.all(promises)
      setSpotifySuggestions(spotify)
      setSoundcloudTracks(soundcloud)
    } catch (error) {
      console.error('Failed to load audio suggestions:', error)
    } finally {
      setLoadingAudio(false)
    }
  }

  const startPractice = useCallback(() => {
    setPracticeState(prev => ({
      ...prev,
      isActive: true,
      isPlaying: true,
      isPaused: false,
      sessionStartTime: Date.now(),
      accuracy: 0,
      totalNotes: 0,
      correctNotes: 0
    }))

    // Start practice timer
    practiceTimerRef.current = setInterval(() => {
      setPracticeState(prev => {
        if (!prev.sessionStartTime) return prev
        
        const duration = Date.now() - prev.sessionStartTime
        const minutes = Math.floor(duration / 60000)
        const seconds = Math.floor((duration % 60000) / 1000)
        
        return {
          ...prev,
          practiceTime: `${minutes}:${seconds.toString().padStart(2, '0')}`
        }
      })
    }, 1000)

    console.log('Practice session started')
  }, [])

  const pausePractice = useCallback(() => {
    setPracticeState(prev => ({
      ...prev,
      isPlaying: false,
      isPaused: true
    }))
    console.log('Practice session paused')
  }, [])

  const resumePractice = useCallback(() => {
    setPracticeState(prev => ({
      ...prev,
      isPlaying: true,
      isPaused: false
    }))
    console.log('Practice session resumed')
  }, [])

  const stopPractice = useCallback(() => {
    if (practiceTimerRef.current) {
      clearInterval(practiceTimerRef.current)
      practiceTimerRef.current = null
    }

    // Calculate final stats
    const duration = practiceState.sessionStartTime 
      ? Date.now() - practiceState.sessionStartTime 
      : 0
    const averageAccuracy = accuracyHistoryRef.current.length > 0
      ? accuracyHistoryRef.current.reduce((a, b) => a + b, 0) / accuracyHistoryRef.current.length
      : 0

    setSessionStats({
      duration: Math.floor(duration / 1000),
      averageAccuracy,
      notesPlayed: practiceState.totalNotes,
      practiceTime: `${Math.floor(duration / 60000)}:${Math.floor((duration % 60000) / 1000).toString().padStart(2, '0')}`
    })

    setPracticeState(prev => ({
      ...prev,
      isActive: false,
      isPlaying: false,
      isPaused: false
    }))

    console.log('Practice session stopped')
  }, [practiceState.sessionStartTime, practiceState.totalNotes])

  const handleAccuracyUpdate = useCallback((accuracy: number) => {
    accuracyHistoryRef.current.push(accuracy)
    if (accuracyHistoryRef.current.length > 100) {
      accuracyHistoryRef.current.shift()
    }

    setPracticeState(prev => ({
      ...prev,
      accuracy,
      totalNotes: prev.totalNotes + 1,
      correctNotes: accuracy >= settings.targetAccuracy 
        ? prev.correctNotes + 1 
        : prev.correctNotes
    }))
  }, [settings.targetAccuracy])

  const handlePositionChange = useCallback((position: { measure: number; beat: number }) => {
    setPracticeState(prev => ({
      ...prev,
      currentPosition: position
    }))
  }, [])

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 90) return 'text-green-600'
    if (accuracy >= 70) return 'text-yellow-600'
    if (accuracy >= 50) return 'text-orange-600'
    return 'text-red-600'
  }

  const getAccuracyBadgeColor = (accuracy: number): string => {
    if (accuracy >= 90) return 'bg-green-100 text-green-800 border-green-200'
    if (accuracy >= 70) return 'bg-yellow-100 text-yellow-800 border-yellow-200'
    if (accuracy >= 50) return 'bg-orange-100 text-orange-800 border-orange-200'
    return 'bg-red-100 text-red-800 border-red-200'
  }

  return (
    <div className={`practice-session-with-feedback ${className}`}>
      {/* Practice Header */}
      <div className="practice-header">
        <div className="session-info">
          <h2 className="session-title">{tabData.title}</h2>
          <p className="session-artist">by {tabData.artist}</p>
          <div className="session-stats">
            {practiceState.isActive && (
              <>
                <span className="stat">
                  <span className="stat-label">Accuracy:</span>
                  <span className={`stat-value ${getAccuracyColor(practiceState.accuracy)}`}>
                    {practiceState.accuracy.toFixed(1)}%
                  </span>
                </span>
                <span className="stat">
                  <span className="stat-label">Notes:</span>
                  <span className="stat-value">
                    {practiceState.correctNotes}/{practiceState.totalNotes}
                  </span>
                </span>
                <span className="stat">
                  <span className="stat-label">Position:</span>
                  <span className="stat-value">
                    {practiceState.currentPosition.measure}:{practiceState.currentPosition.beat}
                  </span>
                </span>
              </>
            )}
          </div>
        </div>

        <div className="practice-controls">
          {!practiceState.isActive ? (
            <button onClick={startPractice} className="btn btn-primary start-btn">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                <polygon points="5,3 19,12 5,21" />
              </svg>
              Start Practice
            </button>
          ) : (
            <div className="active-controls">
              {practiceState.isPlaying ? (
                <button onClick={pausePractice} className="btn btn-secondary">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <rect x="6" y="4" width="4" height="16" />
                    <rect x="14" y="4" width="4" height="16" />
                  </svg>
                  Pause
                </button>
              ) : (
                <button onClick={resumePractice} className="btn btn-primary">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                    <polygon points="5,3 19,12 5,21" />
                  </svg>
                  Resume
                </button>
              )}
              <button onClick={stopPractice} className="btn btn-red">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <rect x="3" y="3" width="18" height="18" />
                </svg>
                Stop
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Practice Area */}
      <div className="practice-content">
        {/* Tab Display */}
        <div className="tab-section">
          <UniversalTabRenderer
            tabData={tabData}
            practiceMode={practiceState.isActive}
            showCursor={practiceState.isActive}
            currentPosition={practiceState.currentPosition}
            onPositionChange={handlePositionChange}
            feedbackMode={settings.showFeedback}
            zoom={1.0}
            className="practice-tab-renderer"
          />
        </div>

        {/* Feedback Panel */}
        {settings.showFeedback && (
          <div className="feedback-section">
            <RealTimeFeedback
              isActive={practiceState.isActive && practiceState.isPlaying}
              onAccuracyUpdate={handleAccuracyUpdate}
              className="practice-feedback"
            />
          </div>
        )}
      </div>

      {/* Audio Reference Panels */}
      {(settings.showSpotify || settings.showSoundCloud) && (
        <div className="audio-references">
          {settings.showSpotify && (
            <div className="spotify-panel">
              <h4 className="panel-title">
                <span className="spotify-icon">🎵</span>
                Spotify References
              </h4>
              {loadingAudio ? (
                <div className="loading-state">Loading suggestions...</div>
              ) : spotifySuggestions.length > 0 ? (
                <div className="audio-list">
                  {spotifySuggestions.slice(0, 3).map((suggestion, index) => (
                    <div key={index} className="audio-item">
                      <div className="audio-info">
                        <div className="track-name">{suggestion.spotifyTrack.name}</div>
                        <div className="track-artist">{suggestion.spotifyTrack.artists[0]?.name}</div>
                        <div className={`confidence-badge ${getAccuracyBadgeColor(suggestion.confidence * 100)}`}>
                          {(suggestion.confidence * 100).toFixed(0)}% match
                        </div>
                      </div>
                      <a 
                        href={suggestion.spotifyTrack.external_urls.spotify}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="play-link"
                      >
                        Open in Spotify
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">No Spotify suggestions found</div>
              )}
            </div>
          )}

          {settings.showSoundCloud && (
            <div className="soundcloud-panel">
              <h4 className="panel-title">
                <span className="soundcloud-icon">🎸</span>
                Guitar Covers
              </h4>
              {loadingAudio ? (
                <div className="loading-state">Loading covers...</div>
              ) : soundcloudTracks.length > 0 ? (
                <div className="audio-list">
                  {soundcloudTracks.slice(0, 3).map((track, index) => (
                    <div key={index} className="audio-item">
                      <div className="audio-info">
                        <div className="track-name">{track.title}</div>
                        <div className="track-artist">{track.user.username}</div>
                        <div className={`type-badge ${
                          track.coverType === 'tutorial' ? 'bg-blue-100 text-blue-800' :
                          track.coverType === 'acoustic' ? 'bg-green-100 text-green-800' :
                          'bg-purple-100 text-purple-800'
                        }`}>
                          {track.coverType}
                        </div>
                      </div>
                      <a 
                        href={track.permalink_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="play-link"
                      >
                        Listen
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">No guitar covers found</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Session Results Modal */}
      {sessionStats && (
        <div className="session-results-overlay">
          <div className="session-results-modal">
            <h3>Practice Session Complete!</h3>
            <div className="results-grid">
              <div className="result-item">
                <div className="result-label">Duration</div>
                <div className="result-value">{sessionStats.practiceTime}</div>
              </div>
              <div className="result-item">
                <div className="result-label">Average Accuracy</div>
                <div className={`result-value ${getAccuracyColor(sessionStats.averageAccuracy)}`}>
                  {sessionStats.averageAccuracy.toFixed(1)}%
                </div>
              </div>
              <div className="result-item">
                <div className="result-label">Notes Played</div>
                <div className="result-value">{sessionStats.notesPlayed}</div>
              </div>
            </div>
            <div className="results-actions">
              <button 
                onClick={() => setSessionStats(null)}
                className="btn btn-primary"
              >
                Continue
              </button>
              <button 
                onClick={startPractice}
                className="btn btn-secondary"
              >
                Practice Again
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .practice-session-with-feedback {
          display: flex;
          flex-direction: column;
          gap: 24px;
          max-width: 100%;
          margin: 0 auto;
        }

        .practice-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
          padding: 24px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
        }

        .session-info h2 {
          margin: 0 0 8px 0;
          font-size: 24px;
          font-weight: 700;
        }

        .session-artist {
          margin: 0 0 16px 0;
          opacity: 0.9;
          font-size: 16px;
        }

        .session-stats {
          display: flex;
          gap: 24px;
          flex-wrap: wrap;
        }

        .stat {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .stat-label {
          font-size: 12px;
          opacity: 0.8;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .stat-value {
          font-size: 18px;
          font-weight: 600;
        }

        .practice-controls {
          display: flex;
          gap: 12px;
        }

        .btn {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 20px;
          border: none;
          border-radius: 8px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 14px;
        }

        .btn-primary {
          background: #3b82f6;
          color: white;
        }

        .btn-primary:hover {
          background: #2563eb;
          transform: translateY(-1px);
        }

        .btn-secondary {
          background: rgba(255, 255, 255, 0.2);
          color: white;
          border: 1px solid rgba(255, 255, 255, 0.3);
        }

        .btn-secondary:hover {
          background: rgba(255, 255, 255, 0.3);
        }

        .btn-red {
          background: #ef4444;
          color: white;
        }

        .btn-red:hover {
          background: #dc2626;
        }

        .start-btn {
          font-size: 16px;
          padding: 16px 32px;
        }

        .active-controls {
          display: flex;
          gap: 8px;
        }

        .practice-content {
          display: grid;
          grid-template-columns: 1fr auto;
          gap: 24px;
          align-items: start;
        }

        .tab-section {
          min-width: 0;
        }

        .feedback-section {
          width: 320px;
          flex-shrink: 0;
        }

        .practice-tab-renderer {
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }

        .practice-feedback {
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }

        .audio-references {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
        }

        .spotify-panel,
        .soundcloud-panel {
          background: white;
          border-radius: 12px;
          padding: 20px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
        }

        .panel-title {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 0 0 16px 0;
          font-size: 16px;
          font-weight: 600;
          color: #1f2937;
        }

        .spotify-icon,
        .soundcloud-icon {
          font-size: 18px;
        }

        .audio-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .audio-item {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          padding: 12px;
          background: #f9fafb;
          border-radius: 8px;
          border: 1px solid #e5e7eb;
        }

        .audio-info {
          flex: 1;
          min-width: 0;
        }

        .track-name {
          font-weight: 500;
          font-size: 14px;
          color: #1f2937;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .track-artist {
          font-size: 12px;
          color: #6b7280;
          margin-top: 2px;
        }

        .confidence-badge,
        .type-badge {
          display: inline-block;
          font-size: 10px;
          font-weight: 500;
          padding: 2px 6px;
          border-radius: 4px;
          margin-top: 4px;
          border: 1px solid;
        }

        .play-link {
          color: #3b82f6;
          text-decoration: none;
          font-size: 12px;
          font-weight: 500;
          padding: 4px 8px;
          border: 1px solid #3b82f6;
          border-radius: 4px;
          transition: all 0.2s;
        }

        .play-link:hover {
          background: #3b82f6;
          color: white;
        }

        .loading-state,
        .empty-state {
          text-align: center;
          color: #6b7280;
          font-size: 14px;
          padding: 20px;
        }

        .session-results-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .session-results-modal {
          background: white;
          border-radius: 16px;
          padding: 32px;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
          max-width: 400px;
          width: 90%;
        }

        .session-results-modal h3 {
          margin: 0 0 24px 0;
          text-align: center;
          font-size: 20px;
          font-weight: 700;
          color: #1f2937;
        }

        .results-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
          margin-bottom: 24px;
        }

        .result-item {
          text-align: center;
          padding: 16px;
          background: #f9fafb;
          border-radius: 8px;
        }

        .result-label {
          font-size: 12px;
          color: #6b7280;
          margin-bottom: 4px;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .result-value {
          font-size: 20px;
          font-weight: 700;
          color: #1f2937;
        }

        .results-actions {
          display: flex;
          gap: 12px;
          justify-content: center;
        }

        /* Responsive Design */
        @media (max-width: 1024px) {
          .practice-content {
            grid-template-columns: 1fr;
          }

          .feedback-section {
            width: 100%;
          }

          .audio-references {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 768px) {
          .practice-header {
            flex-direction: column;
            text-align: center;
          }

          .session-stats {
            justify-content: center;
          }

          .results-grid {
            grid-template-columns: 1fr;
          }

          .results-actions {
            flex-direction: column;
          }
        }
      `}</style>
    </div>
  )
}

export default PracticeSessionWithFeedback