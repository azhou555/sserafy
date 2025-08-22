import React from 'react'
import { MicrophoneState, MicrophoneError } from '../../hooks/useMicrophone'
import { clsx } from '../../utils/clsx'

interface TunerControlsProps {
  micState: MicrophoneState
  micError: MicrophoneError | null
  onStartTuning: () => void
  onStopTuning: () => void
  isActive: boolean
  isListening: boolean
  className?: string
}

export const TunerControls: React.FC<TunerControlsProps> = ({
  micState,
  micError,
  onStartTuning,
  onStopTuning: _onStopTuning,
  isActive,
  isListening,
  className
}) => {
  const getButtonText = () => {
    if (isListening && !isActive) return 'Connecting...'
    if (isActive) return 'Stop Listening'
    
    switch (micState) {
      case 'requesting':
        return 'Requesting access...'
      case 'granted':
        return 'Start Listening'
      case 'denied':
        return 'Access Denied'
      case 'unavailable':
        return 'Not Available'
      case 'error':
        return 'Error - Retry'
      default:
        return 'Start Listening'
    }
  }

  const getButtonColor = () => {
    if (isActive) return 'btn-secondary'
    if (isListening) return 'btn-ghost'
    
    switch (micState) {
      case 'granted':
        return 'btn-primary'
      case 'requesting':
        return 'btn-ghost'
      case 'denied':
      case 'error':
        return 'btn-danger'
      case 'unavailable':
        return 'btn-ghost'
      default:
        return 'btn-primary'
    }
  }

  const isButtonDisabled = () => {
    return micState === 'requesting' || micState === 'unavailable' || (micState === 'denied' && !isActive)
  }

  const handleClick = () => {
    if (isButtonDisabled()) return
    
    // Single toggle function
    onStartTuning()
  }

  return (
    <div className={clsx('space-y-4', className)}>
      {/* Main control button */}
      <button
        onClick={handleClick}
        disabled={isButtonDisabled()}
        className={clsx(
          'btn w-full text-lg py-4',
          getButtonColor(),
          isButtonDisabled() && 'opacity-50 cursor-not-allowed'
        )}
      >
        <span className="flex items-center justify-center gap-2">
          {micState === 'requesting' && (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          )}
          {isListening && !isActive && (
            <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
          )}
          {isActive && (
            <div className="w-5 h-5 bg-current rounded-full animate-pulse" />
          )}
          {!isActive && !isListening && micState === 'granted' && (
            <MicrophoneIcon className="w-5 h-5" />
          )}
          {getButtonText()}
        </span>
      </button>

      {/* Error message */}
      {micError && (
        <div className="card p-4 border-red-500/20 bg-red-500/5">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 text-red-500 flex-shrink-0">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.728-.833-2.498 0L4.316 15.5c-.77.833.192 2.5 1.732 2.5z" />
              </svg>
            </div>
            <div className="flex-1">
              <div className="font-semibold text-red-500">{micError.message}</div>
              <div className="text-xs text-red-600 mt-1 font-mono">Type: {micError.type}</div>
              {micError.details && (
                <div className="text-sm text-text/70 mt-1">{micError.details}</div>
              )}
              {micState === 'error' && (
                <div className="text-xs text-gray-500 mt-2">
                  <p>Debug info:</p>
                  <p>• State: {micState}</p>
                  <p>• getUserMedia: {navigator.mediaDevices && 'getUserMedia' in navigator.mediaDevices ? 'Available' : 'Not available'}</p>
                  <p>• AudioContext: {window.AudioContext || (window as any).webkitAudioContext ? 'Available' : 'Not available'}</p>
                  <button 
                    onClick={() => window.location.reload()} 
                    className="btn btn-secondary mt-2 text-xs px-2 py-1"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Instructions */}
      {!micError && micState === 'idle' && (
        <div className="text-center text-text/60 text-sm">
          <p>Click &quot;Start Tuning&quot; to begin.</p>
          <p className="mt-1">Play one string at a time for best results.</p>
        </div>
      )}

      {/* Active instructions */}
      {isActive && (
        <div className="text-center text-text/60 text-sm">
          <p>  Play a string to see tuning feedback</p>
          <p className="mt-1">Hold the note steady for accurate readings</p>
        </div>
      )}

      {/* Demo mode notice */}
      {micState === 'unavailable' && (
        <div className="card p-4 border-blue-500/20 bg-blue-500/5">
          <div className="text-center text-blue-500">
            <div className="font-semibold">Demo Mode Available</div>
            <div className="text-sm text-text/70 mt-1">
              Your browser doesn&apos;t support microphone access, but you can still explore the tuner interface.
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function MicrophoneIcon(props: React.ComponentProps<'svg'>) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
    </svg>
  )
}