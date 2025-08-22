import React, { useState } from 'react'
import { clsx } from '../../utils/clsx'
import { getAudioSynthesizer } from '../../utils/audioSynthesis'

interface DemoControlsProps {
  isActive: boolean
  onStart: () => void
  onStop: () => void
  onNext: () => void
  className?: string
}

export const DemoControls: React.FC<DemoControlsProps> = ({
  isActive,
  onStart,
  onStop,
  onNext,
  className
}) => {
  const [volume, setVolume] = useState(50)

  const handleVolumeChange = (newVolume: number) => {
    setVolume(newVolume)
    const synthesizer = getAudioSynthesizer()
    synthesizer.setVolume(newVolume / 100)
  }
  return (
    <div className={clsx('space-y-4', className)}>
      {/* Demo mode indicator */}
      <div className="card p-4 border-blue-500/20 bg-blue-500/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
            Demo
          </div>
          <div>
            <div className="font-semibold text-blue-500">Demo Mode</div>
            <div className="text-sm text-text/70">
              Explore the tuner interface with simulated guitar frequencies
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex gap-3">
        <button
          onClick={isActive ? onStop : onStart}
          className={clsx(
            'btn flex-1',
            isActive ? 'btn-secondary' : 'btn-primary'
          )}
        >
          {isActive ? 'Stop Demo' : 'Start Demo'}
        </button>
        
        {isActive && (
          <button
            onClick={onNext}
            className="btn btn-ghost px-4"
            aria-label="Next frequency"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>

      {/* Volume control */}
      <div className="card p-4">
        <div className="flex items-center gap-3">
          <svg className="w-4 h-4 text-text/60" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M9 12a1 1 0 01-1.708-.707L3.879 7.88A1 1 0 013.172 7H1a1 1 0 00-1 1v8a1 1 0 001 1h2.172a1 1 0 00.707-.293l3.413-3.413A1 1 0 009 12z" />
          </svg>
          <div className="flex-1">
            <input
              type="range"
              min="0"
              max="100"
              value={volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="w-full h-2 bg-border rounded-lg appearance-none cursor-pointer"
              style={{
                background: `linear-gradient(to right, rgb(var(--color-accent)) 0%, rgb(var(--color-accent)) ${volume}%, rgb(var(--color-border)) ${volume}%, rgb(var(--color-border)) 100%)`
              }}
            />
          </div>
          <span className="text-sm text-text/60 w-8">{volume}%</span>
        </div>
      </div>

      {/* Demo instructions */}
      {isActive ? (
        <div className="text-center text-text/60 text-sm">
          <p>🎵 Demo is cycling through different guitar frequencies with sound</p>
          <p className="mt-1">Click the arrow to manually advance, or wait 3 seconds</p>
        </div>
      ) : (
        <div className="text-center text-text/60 text-sm">
          <p>Click &quot;Start Demo&quot; to see and hear how the tuner works</p>
          <p className="mt-1">Perfect for testing without a guitar or microphone</p>
        </div>
      )}
    </div>
  )
}