import React, { useState, useEffect } from 'react'
import { useTuner } from '../hooks/useTuner'
import { useDemoTuner } from '../hooks/useDemoTuner'
import { TunerDisplay } from '../components/tuner/TunerDisplay'
import { TunerGauge } from '../components/tuner/TunerGauge'
// import { TunerControls } from '../components/tuner/TunerControls'
import { DemoControls } from '../components/tuner/DemoControls'
import { GuitarFretboard } from '../components/guitar/GuitarFretboard'

export const Tuner: React.FC = () => {
  const tuner = useTuner()
  const demoTuner = useDemoTuner()
  const [forceDemo, setForceDemo] = useState(false)

  // Use demo mode if microphone is unavailable/failed or manually forced
  const shouldUseDemo = forceDemo || 
                        tuner.microphoneState.state === 'unavailable' || 
                        tuner.microphoneState.state === 'error' ||
                        tuner.microphoneState.state === 'denied'
  const currentTuner = shouldUseDemo ? demoTuner : tuner

  // Get the active string number from tuning result
  const getActiveString = () => {
    if (!currentTuner.tuningResult) return undefined
    return currentTuner.tuningResult.targetString.number
  }

  // Create string states for the fretboard
  const getStringStates = () => {
    const activeString = getActiveString()
    return Array.from({ length: 6 }, (_, i) => ({
      stringNumber: i + 1,
      isActive: activeString === i + 1,
      isInTune: activeString === i + 1 ? currentTuner.tuningResult?.isInTune : false,
      isHighlighted: false
    }))
  }

  // Auto-start tuning when page loads (unless demo mode is forced)
  useEffect(() => {
    console.log('🔄 Tuner page effect triggered:', {
      forceDemo,
      isActive: tuner.isActive,
      isListening: tuner.isListening,
      micState: tuner.microphoneState.state
    })
    
    // Only auto-start once when page loads, not on every state change
    if (!forceDemo && !tuner.isActive && !tuner.isListening && tuner.microphoneState.state === 'idle') {
      console.log('  Auto-starting tuner...')
      tuner.startTuning()
    }
  }, [forceDemo]) // Removed tuner from dependencies to prevent loops

  // Handle demo mode toggle - stop real tuning when switching to demo
  useEffect(() => {
    if (forceDemo && tuner.isActive) {
      tuner.stopTuning()
    }
  }, [forceDemo, tuner.isActive]) // Only depend on what we actually need

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center">
        <div className="flex items-center justify-between mb-4">
          <div></div> {/* Spacer */}
          <h1 className="text-3xl font-bold text-text">Guitar Tuner</h1>
          {/* Mode toggle */}
          <button
            onClick={() => setForceDemo(!forceDemo)}
            className="btn btn-ghost text-sm px-3 py-1"
            title={shouldUseDemo ? 'Switch to Microphone Mode' : 'Switch to Demo Mode'}
          >
            {shouldUseDemo ? '🎤 Mic' : '🎵 Demo'}
          </button>
        </div>
        <p className="text-text/70">
          {shouldUseDemo 
            ? 'Demo mode - explore the tuner interface with simulated frequencies'
            : 'Tune your guitar with precision. Play one string at a time for best results.'
          }
        </p>
      </div>

      {/* Main Content - Side by side layout */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Side - Guitar Fretboard */}
        <div className="lg:col-span-1">
          <div className="card p-4 h-fit">
            <h3 className="text-lg font-semibold text-text mb-4 text-center">Fretboard</h3>
            <GuitarFretboard
              strings={getStringStates()}
              activeString={getActiveString()}
              numberOfFrets={12}
              showFretNumbers={true}
              className="flex justify-center"
            />
          </div>
        </div>

        {/* Right Side - Tuner Components */}
        <div className="lg:col-span-3 space-y-6">
          {/* Main tuner display */}
          <TunerDisplay
            tuningResult={currentTuner.tuningResult}
            frequency={currentTuner.frequency}
            isListening={shouldUseDemo ? currentTuner.isActive : (tuner.isActive || tuner.isListening)}
          />

          {/* Visual gauge and confidence in a row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Visual gauge */}
            <div className="card p-6">
              <TunerGauge 
                tuningResult={currentTuner.tuningResult}
                className="mb-4"
              />
            </div>
            
            {/* Confidence and status */}
            <div className="space-y-4">
              {/* Confidence indicator */}
              {currentTuner.isActive && (
                <div className="card p-4">
                  <div className="text-center">
                    <div className="text-sm text-text/60 mb-2">
                      {shouldUseDemo ? 'Demo Signal' : 'Signal Strength'}
                    </div>
                    <div className="w-full bg-border rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all duration-200"
                        style={{ width: `${currentTuner.confidence * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}
              
              {/* Status indicator */}
              <div className="card p-4">
                <div className="text-center">
                  <div className="text-sm text-text/60 mb-2">Status</div>
                  <div className="text-lg font-semibold">
                    {(() => {
                      const status = shouldUseDemo ? (
                        demoTuner.isActive ? (
                          <span className="text-green-500">Demo Active</span>
                        ) : (
                          <DemoControls
                            isActive={demoTuner.isActive}
                            onStart={demoTuner.startDemo}
                            onStop={demoTuner.stopDemo}
                            onNext={demoTuner.nextFrequency}
                          />
                        )
                      ) : tuner.isActive ? (
                        <span className="text-green-500">Listening</span>
                      ) : tuner.isListening ? (
                        <span className="text-blue-500">Starting...</span>
                      ) : tuner.microphoneState.state === 'requesting' ? (
                        <div className="text-center">
                          <span className="text-yellow-500">Waiting for microphone permission...</span>
                          <div className="text-xs text-text/60 mt-1 mb-2">
                            If no browser prompt appears, check your address bar for a microphone icon (🎤) or use the button below
                          </div>
                          <div className="flex flex-col gap-2">
                            <button 
                              onClick={() => {
                                tuner.stopTuning()
                                tuner.microphoneState.resetMicrophone()
                                setTimeout(() => tuner.startTuning(), 200)
                              }}
                              className="btn btn-secondary text-xs px-2 py-1"
                            >
                              Try Again
                            </button>
                            <button 
                              onClick={() => {
                                const isHttps = window.location.protocol === 'https:'
                                const message = `🔧 Microphone Permission Help:

1. Check URL: ${window.location.href}
   ${isHttps ? '✅ HTTPS (Good)' : '❌ HTTP (Microphone requires HTTPS)'}

2. Look for microphone icon (🎤) in address bar
   - Click it and select "Allow"

3. Browser Settings:
   - Chrome: Click lock icon → Site Settings → Microphone → Allow
   - Firefox: Click shield icon → Permissions → Microphone → Allow
   - Safari: Safari menu → Settings for This Website → Microphone → Allow

4. If still stuck, try refreshing or restarting browser`
                                alert(message)
                              }}
                              className="btn btn-ghost text-xs px-2 py-1"
                            >
                              Permission Help
                            </button>
                          </div>
                        </div>
                      ) : tuner.microphoneState.state === 'denied' ? (
                        <div className="text-center">
                          <span className="text-red-500">Microphone Denied</span>
                          <div className="text-xs text-text/60 mt-1">
                            Please enable microphone access in browser settings
                          </div>
                        </div>
                      ) : tuner.microphoneState.state === 'error' ? (
                        <div className="text-center">
                          <span className="text-red-500">Error: {tuner.microphoneState.error?.message}</span>
                          <button 
                            onClick={() => {
                              tuner.stopTuning()
                              tuner.microphoneState.resetMicrophone()
                              setTimeout(() => tuner.startTuning(), 200)
                            }}
                            className="btn btn-secondary text-xs mt-2 px-2 py-1"
                          >
                            Try Again
                          </button>
                        </div>
                      ) : (
                        <span className="text-yellow-500">Initializing...</span>
                      )
                      
                      console.log('🎛️ UI Status:', {
                        shouldUseDemo,
                        tunerActive: tuner.isActive,
                        tunerListening: tuner.isListening,
                        micState: tuner.microphoneState.state,
                        micError: tuner.microphoneState.error?.message,
                        currentStatus: status
                      })
                      
                      return status
                    })()}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reference sections in a compact layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* String reference */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-text mb-4">Standard Tuning (EADGBE)</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { string: '6th (Low E)', note: 'E2', freq: '82.4 Hz' },
              { string: '5th (A)', note: 'A2', freq: '110.0 Hz' },
              { string: '4th (D)', note: 'D3', freq: '146.8 Hz' },
              { string: '3rd (G)', note: 'G3', freq: '196.0 Hz' },
              { string: '2nd (B)', note: 'B3', freq: '246.9 Hz' },
              { string: '1st (High E)', note: 'E4', freq: '329.6 Hz' },
            ].map((item) => (
              <div key={item.string} className="text-center p-2 bg-surface/50 rounded-lg">
                <div className="font-semibold text-text text-sm">{item.note}</div>
                <div className="text-xs text-text/70">{item.string}</div>
                <div className="text-xs text-text/50 font-mono">{item.freq}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Tips */}
        <div className="card p-6">
          <h3 className="text-lg font-semibold text-text mb-4">Tuning Tips</h3>
          <ul className="space-y-2 text-text/80 text-sm">
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Play one string at a time</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Hold notes steady for 2-3 seconds</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Tune in a quiet environment</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Start with low E (6th) string</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary mt-1">•</span>
              <span>Green means in tune (±5 cents)</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  )
}