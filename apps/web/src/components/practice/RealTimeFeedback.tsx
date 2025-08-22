import React, { useState, useEffect, useRef } from 'react'
import { AudioAnalysisService, PitchResult } from '../../services/audioAnalysisService'

interface RealTimeFeedbackProps {
  isActive: boolean
  expectedNote?: string
  expectedFrequency?: number
  onAccuracyUpdate?: (accuracy: number) => void
  className?: string
}

interface FeedbackState {
  currentNote: string
  frequency: number
  confidence: number
  accuracy: number
  isCorrect: boolean
  centsDiff: number
  timestamp: number
}

const RealTimeFeedback: React.FC<RealTimeFeedbackProps> = ({
  isActive,
  expectedNote,
  expectedFrequency,
  onAccuracyUpdate,
  className = ''
}) => {
  const [isInitialized, setIsInitialized] = useState(false)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [feedback, setFeedback] = useState<FeedbackState | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [recentAccuracy, setRecentAccuracy] = useState<number[]>([])
  
  const audioServiceRef = useRef<AudioAnalysisService | null>(null)
  const accuracyWindowRef = useRef<number[]>([])

  useEffect(() => {
    audioServiceRef.current = new AudioAnalysisService({
      updateInterval: 50, // 20 FPS for smooth feedback
      pitchThreshold: 0.6 // Lower threshold for better responsiveness
    })

    return () => {
      if (audioServiceRef.current) {
        audioServiceRef.current.cleanup()
      }
    }
  }, [])

  useEffect(() => {
    if (isActive && !isAnalyzing) {
      startAnalysis()
    } else if (!isActive && isAnalyzing) {
      stopAnalysis()
    }
  }, [isActive])

  const startAnalysis = async () => {
    if (!audioServiceRef.current) return

    try {
      setError(null)
      await audioServiceRef.current.initialize()
      setIsInitialized(true)

      await audioServiceRef.current.startAnalysis(handlePitchDetection)
      setIsAnalyzing(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start audio analysis')
      console.error('Audio analysis error:', err)
    }
  }

  const stopAnalysis = () => {
    if (audioServiceRef.current) {
      audioServiceRef.current.stopAnalysis()
      setIsAnalyzing(false)
      setFeedback(null)
    }
  }

  const handlePitchDetection = (result: PitchResult) => {
    const accuracy = calculateAccuracy(result)
    const isCorrect = accuracy >= 80 // 80% accuracy threshold

    const newFeedback: FeedbackState = {
      currentNote: result.note,
      frequency: result.frequency,
      confidence: result.confidence,
      accuracy,
      isCorrect,
      centsDiff: result.cents,
      timestamp: result.timestamp
    }

    setFeedback(newFeedback)

    // Update rolling accuracy window
    accuracyWindowRef.current.push(accuracy)
    if (accuracyWindowRef.current.length > 20) {
      accuracyWindowRef.current.shift()
    }

    const avgAccuracy = accuracyWindowRef.current.reduce((a, b) => a + b, 0) / accuracyWindowRef.current.length
    setRecentAccuracy([...accuracyWindowRef.current])
    onAccuracyUpdate?.(avgAccuracy)
  }

  const calculateAccuracy = (result: PitchResult): number => {
    if (!expectedNote && !expectedFrequency) return 100

    if (expectedNote && result.note) {
      // Note-based comparison
      const expectedBaseNote = expectedNote.replace(/\d+$/, '')
      const currentBaseNote = result.note.replace(/\d+$/, '')
      
      if (expectedBaseNote === currentBaseNote) {
        // Same note, check cent deviation
        const centsTolerance = 25 // ±25 cents tolerance
        const accuracy = Math.max(0, 100 - (Math.abs(result.cents) / centsTolerance) * 100)
        return Math.min(100, accuracy)
      } else {
        return 0 // Wrong note
      }
    }

    if (expectedFrequency) {
      // Frequency-based comparison
      const frequencyTolerance = expectedFrequency * 0.02 // 2% tolerance
      const diff = Math.abs(result.frequency - expectedFrequency)
      const accuracy = Math.max(0, 100 - (diff / frequencyTolerance) * 100)
      return Math.min(100, accuracy)
    }

    return 100
  }

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 90) return 'text-green-500'
    if (accuracy >= 70) return 'text-yellow-500'
    if (accuracy >= 50) return 'text-orange-500'
    return 'text-red-500'
  }

  const getAccuracyBgColor = (accuracy: number): string => {
    if (accuracy >= 90) return 'bg-green-100 border-green-300'
    if (accuracy >= 70) return 'bg-yellow-100 border-yellow-300'
    if (accuracy >= 50) return 'bg-orange-100 border-orange-300'
    return 'bg-red-100 border-red-300'
  }

  const formatCents = (cents: number): string => {
    const sign = cents > 0 ? '+' : ''
    return `${sign}${cents}¢`
  }

  if (error) {
    return (
      <div className={`bg-red-50 border border-red-200 rounded-lg p-4 ${className}`}>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          <span className="text-red-700 font-medium">Audio Error</span>
        </div>
        <p className="text-red-600 text-sm mt-1">{error}</p>
        <button
          onClick={startAnalysis}
          className="mt-2 px-3 py-1 bg-red-600 text-white text-sm rounded hover:bg-red-700 transition-colors"
        >
          Retry
        </button>
      </div>
    )
  }

  if (!isActive) {
    return (
      <div className={`bg-gray-50 border border-gray-200 rounded-lg p-4 ${className}`}>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-gray-400 rounded-full"></div>
          <span className="text-gray-600 font-medium">Real-time Feedback</span>
        </div>
        <p className="text-gray-500 text-sm mt-1">Click "Start Practice" to begin audio analysis</p>
      </div>
    )
  }

  if (!isInitialized || !isAnalyzing) {
    return (
      <div className={`bg-blue-50 border border-blue-200 rounded-lg p-4 ${className}`}>
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse"></div>
          <span className="text-blue-700 font-medium">Initializing Audio...</span>
        </div>
        <p className="text-blue-600 text-sm mt-1">Setting up microphone and pitch detection</p>
      </div>
    )
  }

  return (
    <div className={`bg-white border border-gray-200 rounded-lg shadow-sm ${className}`}>
      {/* Header */}
      <div className="border-b border-gray-100 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
            <span className="font-medium text-gray-900">Live Feedback</span>
          </div>
          {feedback && (
            <div className={`px-2 py-1 rounded text-xs font-medium ${getAccuracyBgColor(feedback.accuracy)}`}>
              {feedback.accuracy.toFixed(0)}% accurate
            </div>
          )}
        </div>
      </div>

      {/* Main Feedback Display */}
      <div className="p-4 space-y-4">
        {feedback ? (
          <>
            {/* Current Note & Frequency */}
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-gray-900">{feedback.currentNote || '—'}</div>
                <div className="text-sm text-gray-600">Detected Note</div>
              </div>
              <div className="text-center">
                <div className="text-lg font-semibold text-gray-900">
                  {feedback.frequency.toFixed(1)} Hz
                </div>
                <div className="text-sm text-gray-600">Frequency</div>
              </div>
            </div>

            {/* Accuracy Indicator */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Pitch Accuracy</span>
                <span className={`text-sm font-semibold ${getAccuracyColor(feedback.accuracy)}`}>
                  {feedback.accuracy.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-200 ${
                    feedback.accuracy >= 90 ? 'bg-green-500' :
                    feedback.accuracy >= 70 ? 'bg-yellow-500' :
                    feedback.accuracy >= 50 ? 'bg-orange-500' : 'bg-red-500'
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, feedback.accuracy))}%` }}
                />
              </div>
            </div>

            {/* Pitch Deviation */}
            {feedback.centsDiff !== 0 && (
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-600">Pitch Deviation</span>
                <span className={`font-mono ${
                  Math.abs(feedback.centsDiff) <= 10 ? 'text-green-600' :
                  Math.abs(feedback.centsDiff) <= 25 ? 'text-yellow-600' : 'text-red-600'
                }`}>
                  {formatCents(feedback.centsDiff)}
                </span>
              </div>
            )}

            {/* Expected vs Actual */}
            {expectedNote && (
              <div className="bg-gray-50 rounded-lg p-3">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-600">Expected</div>
                    <div className="font-semibold text-gray-900">{expectedNote}</div>
                  </div>
                  <div>
                    <div className="text-gray-600">Playing</div>
                    <div className={`font-semibold ${feedback.isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                      {feedback.currentNote || '—'}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Confidence Indicator */}
            <div className="flex justify-between items-center text-xs text-gray-500">
              <span>Confidence: {(feedback.confidence * 100).toFixed(0)}%</span>
              <span>Updated {new Date(feedback.timestamp).toLocaleTimeString()}</span>
            </div>
          </>
        ) : (
          <div className="text-center py-8">
            <div className="text-gray-400 text-lg">🎸</div>
            <div className="text-gray-600 text-sm mt-2">Play a note to see feedback</div>
          </div>
        )}
      </div>

      {/* Recent Accuracy Trend */}
      {recentAccuracy.length > 5 && (
        <div className="border-t border-gray-100 px-4 py-3">
          <div className="flex items-center space-x-2 mb-2">
            <span className="text-xs font-medium text-gray-600">Accuracy Trend</span>
          </div>
          <div className="flex space-x-1 h-6">
            {recentAccuracy.slice(-15).map((accuracy, index) => (
              <div
                key={index}
                className={`flex-1 rounded-sm ${
                  accuracy >= 90 ? 'bg-green-300' :
                  accuracy >= 70 ? 'bg-yellow-300' :
                  accuracy >= 50 ? 'bg-orange-300' : 'bg-red-300'
                }`}
                style={{ height: `${Math.max(10, (accuracy / 100) * 100)}%` }}
                title={`${accuracy.toFixed(0)}% accurate`}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default RealTimeFeedback