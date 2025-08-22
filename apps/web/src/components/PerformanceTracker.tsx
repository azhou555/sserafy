import React, { useState, useEffect, useRef, useCallback } from 'react';
import { audioProcessingService, PitchDetectionResult, MistakeEvent } from '../services/audioProcessingService';
import { timingService, PlaybackConfig, TabMeasure, TimingService } from '../services/timingService';
import { sessionService, PlaybackSessionData } from '../services/sessionService';
import { getBackingTrackPlayer } from '../utils/backingTrack';
import PerformanceFeedback from './PerformanceFeedback';
import SessionSummary from './SessionSummary';

interface PerformanceTrackerProps {
  tabData: {
    title: string;
    artist: string;
    fileId?: string;
    externalTabId?: string;
    provider?: string;
    measures?: TabMeasure[];
  };
  practiceMode: 'free-play' | 'metronome' | 'backing-track';
  bpm?: number;
  difficulty?: number;
}

export const PerformanceTracker: React.FC<PerformanceTrackerProps> = ({
  tabData,
  practiceMode,
  bpm = 120,
  difficulty
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [sessionComplete, setSessionComplete] = useState(false);
  const [sessionData, setSessionData] = useState<PlaybackSessionData | null>(null);
  const [mistakes, setMistakes] = useState<MistakeEvent[]>([]);
  const [currentMeasure, setCurrentMeasure] = useState(1);
  const [currentBeat, setCurrentBeat] = useState(1);
  const [error, setError] = useState<string | null>(null);
  
  const tabContainerRef = useRef<HTMLDivElement>(null);
  const sessionStartTime = useRef<number | null>(null);
  const pitchDetectionInterval = useRef<NodeJS.Timeout | null>(null);
  const backingTrackPlayer = useRef(getBackingTrackPlayer());

  // Initialize services
  useEffect(() => {
    const initServices = async () => {
      try {
        await audioProcessingService.initialize();
        await timingService.initialize();
        setIsInitialized(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize audio services');
      }
    };

    initServices();

    return () => {
      audioProcessingService.cleanup();
      timingService.cleanup();
      backingTrackPlayer.current.dispose();
    };
  }, []);

  // Start performance tracking
  const startTracking = useCallback(async () => {
    if (!isInitialized) {
      setError('Services not initialized');
      return;
    }

    try {
      setError(null);
      
      // Start audio listening
      await audioProcessingService.startListening();
      
      // Configure timing service
      const config: PlaybackConfig = {
        bpm,
        timeSignature: [4, 4],
        startTime: 0,
        metronomeEnabled: practiceMode === 'metronome'
      };

      // Use provided measures or convert tab data
      const measures = tabData.measures || 
        TimingService.convertTabToNotes(`${tabData.title} - ${tabData.artist}`, bpm);
      
      // Start timing session
      timingService.startSession(config, measures);
      
      // Start backing track based on practice mode
      if (practiceMode === 'metronome') {
        await backingTrackPlayer.current.startMetronome(bpm);
      } else if (practiceMode === 'backing-track') {
        await backingTrackPlayer.current.startBackingTrack(bpm, 'I-V-vi-IV');
      }
      
      setIsRecording(true);
      sessionStartTime.current = Date.now();
      
      // Start pitch detection loop
      startPitchDetection();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start tracking');
    }
  }, [isInitialized, bpm, practiceMode, tabData]);

  // Stop performance tracking
  const stopTracking = useCallback(async () => {
    if (!isRecording) return;

    try {
      // Stop audio processing
      audioProcessingService.stopListening();
      
      // Stop backing track/metronome
      backingTrackPlayer.current.stop();
      
      // Stop pitch detection
      if (pitchDetectionInterval.current) {
        clearInterval(pitchDetectionInterval.current);
        pitchDetectionInterval.current = null;
      }
      
      // End timing session and get summary
      const session = timingService.endSession();
      const summary = timingService.generateSessionSummary();
      
      setIsRecording(false);
      
      if (summary && session) {
        // Create session data for API
        const sessionData: Omit<PlaybackSessionData, 'id' | 'createdAt' | 'updatedAt'> = {
          fileId: tabData.fileId,
          externalTabId: tabData.externalTabId,
          provider: tabData.provider,
          tabTitle: tabData.title,
          tabArtist: tabData.artist,
          accuracy: summary.accuracy,
          timingCategory: summary.timingCategory as any,
          avgTimingOffset: summary.avgTimingOffset,
          totalNotesPlayed: summary.totalNotesPlayed,
          correctNotes: summary.correctNotes,
          incorrectNotes: summary.incorrectNotes,
          missedNotes: summary.missedNotes,
          mistakeTimestamps: summary.mistakeTimestamps,
          sessionDuration: summary.sessionDuration,
          bpm,
          practiceMode,
          difficulty
        };

        // Save session to API
        try {
          const savedSession = await sessionService.createSession(sessionData);
          setSessionData(savedSession);
        } catch (saveError) {
          console.error('Failed to save session:', saveError);
          // Still show summary even if save fails
          setSessionData(sessionData as PlaybackSessionData);
        }
        
        setSessionComplete(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to stop tracking');
    }
  }, [isRecording, bpm, practiceMode, difficulty, tabData]);

  // Pitch detection loop
  const startPitchDetection = useCallback(() => {
    if (pitchDetectionInterval.current) {
      clearInterval(pitchDetectionInterval.current);
    }

    pitchDetectionInterval.current = setInterval(async () => {
      try {
        const pitchResult = await audioProcessingService.detectPitch();
        
        if (pitchResult) {
          // Process pitch with timing service
          timingService.processPitchDetection(pitchResult);
          
          // Update mistakes from current session
          const currentSession = timingService.getCurrentSession();
          if (currentSession) {
            setMistakes([...currentSession.mistakes]);
            
            // Update current position (simplified)
            const elapsed = (Date.now() - sessionStartTime.current!) / 1000;
            const beatsElapsed = (elapsed * bpm) / 60;
            const measure = Math.floor(beatsElapsed / 4) + 1;
            const beat = Math.floor(beatsElapsed % 4) + 1;
            
            setCurrentMeasure(measure);
            setCurrentBeat(beat);
          }
        }
      } catch (err) {
        console.error('Pitch detection error:', err);
      }
    }, 100); // Check every 100ms
  }, [bpm]);

  // Handle replay session
  const handleReplay = useCallback(() => {
    setSessionComplete(false);
    setSessionData(null);
    setMistakes([]);
    setCurrentMeasure(1);
    setCurrentBeat(1);
    startTracking();
  }, [startTracking]);

  // Handle new session
  const handleNewSession = useCallback(() => {
    setSessionComplete(false);
    setSessionData(null);
    setMistakes([]);
    setCurrentMeasure(1);
    setCurrentBeat(1);
  }, []);

  // Handle view history
  const handleViewHistory = useCallback(() => {
    // Navigate to history page - implement based on your routing solution
    window.location.href = '/history';
  }, []);

  if (error) {
    return (
      <div className="performance-tracker-error p-4 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-red-800 font-medium">Error</h3>
        <p className="text-red-700">{error}</p>
        <button
          onClick={() => setError(null)}
          className="mt-2 px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Dismiss
        </button>
      </div>
    );
  }

  if (sessionComplete && sessionData) {
    return (
      <SessionSummary
        sessionData={{
          ...sessionData,
          tabTitle: tabData.title,
          tabArtist: tabData.artist,
          practiceMode,
          bpm,
          mistakeTimestamps: mistakes
        }}
        onReplay={handleReplay}
        onNewSession={handleNewSession}
        onViewHistory={handleViewHistory}
      />
    );
  }

  return (
    <div className="performance-tracker relative">
      {/* Tab container */}
      <div ref={tabContainerRef} className="tab-container relative bg-white dark:bg-gray-800 rounded-lg p-6">
        <div className="tab-header mb-4">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
            {tabData.title}
          </h2>
          <p className="text-gray-600 dark:text-gray-400">by {tabData.artist}</p>
          {difficulty && (
            <div className="mt-2 flex items-center">
              <span className="text-sm text-gray-500 dark:text-gray-400 mr-2">Difficulty:</span>
              <div className="flex">
                {Array.from({ length: 5 }, (_, i) => (
                  <div
                    key={i}
                    className={`w-3 h-3 rounded-full mr-1 ${
                      i < difficulty 
                        ? 'bg-yellow-400' 
                        : 'bg-gray-300 dark:bg-gray-600'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Tab notation display */}
        <div className="tab-notation bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <div className="mb-4 text-center">
            <span className="text-sm text-gray-500 dark:text-gray-400">Tab Notation</span>
          </div>
          
          {/* Improved tab display */}
          <div className="font-mono text-base leading-8 text-gray-800 dark:text-gray-200 space-y-1 overflow-x-auto">
            {/* String labels and frets */}
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">E</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '10%'}}>0</span>
                <span className="absolute" style={{left: '30%'}}>2</span>
                <span className="absolute" style={{left: '50%'}}>3</span>
                <span className="absolute" style={{left: '70%'}}>0</span>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">B</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '10%'}}>1</span>
                <span className="absolute" style={{left: '30%'}}>3</span>
                <span className="absolute" style={{left: '50%'}}>0</span>
                <span className="absolute" style={{left: '70%'}}>1</span>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">G</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '10%'}}>0</span>
                <span className="absolute" style={{left: '30%'}}>2</span>
                <span className="absolute" style={{left: '50%'}}>0</span>
                <span className="absolute" style={{left: '70%'}}>2</span>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">D</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '10%'}}>2</span>
                <span className="absolute" style={{left: '30%'}}>0</span>
                <span className="absolute" style={{left: '50%'}}>0</span>
                <span className="absolute" style={{left: '70%'}}>2</span>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">A</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '10%'}}>3</span>
                <span className="absolute" style={{left: '50%'}}>2</span>
                <span className="absolute" style={{left: '70%'}}>0</span>
              </div>
            </div>
            <div className="flex items-center">
              <span className="text-gray-500 dark:text-gray-400 w-4 text-right mr-2">E</span>
              <div className="border-b-2 border-gray-400 dark:border-gray-500 flex-1 relative">
                <span className="absolute" style={{left: '30%'}}>2</span>
                <span className="absolute" style={{left: '50%'}}>3</span>
              </div>
            </div>
          </div>
          
          {/* Progress bar showing current position */}
          {isRecording && (
            <div className="mt-4 bg-gray-200 dark:bg-gray-700 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{
                  width: `${Math.min(((currentMeasure - 1) * 4 + currentBeat) / 16 * 100, 100)}%`
                }}
              />
            </div>
          )}
        </div>

        {/* Performance feedback overlay */}
        <PerformanceFeedback
          isRecording={isRecording}
          mistakes={mistakes}
          timingAnalyses={timingService.getCurrentSession()?.timingAnalyses || []}
          tabContainerRef={tabContainerRef}
          currentMeasure={currentMeasure}
          currentBeat={currentBeat}
        />
      </div>

      {/* Control buttons */}
      <div className="control-buttons mt-6 flex justify-center space-x-4">
        {!isInitialized ? (
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <p className="text-gray-600 dark:text-gray-400">Initializing audio services...</p>
          </div>
        ) : !isRecording ? (
          <button
            onClick={startTracking}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center space-x-2"
            data-testid="start-practice"
          >
            <span>🎵</span>
            <span>Start Practice</span>
          </button>
        ) : (
          <button
            onClick={stopTracking}
            className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center space-x-2"
            data-testid="stop-practice"
          >
            <span>⏹️</span>
            <span>Stop Practice</span>
          </button>
        )}
      </div>

      {/* Practice settings */}
      <div className="practice-settings mt-4 bg-gray-50 dark:bg-gray-800 rounded-lg p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Practice Mode
            </label>
            <div className="text-sm text-gray-600 dark:text-gray-400 capitalize">
              {practiceMode.replace('-', ' ')}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Tempo
            </label>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              {bpm} BPM
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Current Position
            </label>
            <div className="text-sm text-gray-600 dark:text-gray-400">
              Measure {currentMeasure}, Beat {currentBeat}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PerformanceTracker;