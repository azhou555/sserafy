import React, { useState } from 'react'

export const TunerSimple: React.FC = () => {
  const [forceDemo, setForceDemo] = useState(false)

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      {/* Header */}
      <div className="text-center">
        <div className="flex items-center justify-between mb-4">
          <div></div> {/* Spacer */}
          <h1 className="text-3xl font-bold text-text">Guitar Tuner</h1>
          {/* Mode toggle */}
          <button
            onClick={() => setForceDemo(!forceDemo)}
            className="btn btn-ghost text-sm px-3 py-1"
            title={forceDemo ? 'Switch to Microphone Mode' : 'Switch to Demo Mode'}
          >
            {forceDemo ? '🎤 Mic' : '🎵 Demo'}
          </button>
        </div>
        <p className="text-text/70">
          {forceDemo 
            ? 'Demo mode - explore the tuner interface with simulated frequencies'
            : 'Tune your guitar with precision. Play one string at a time for best results.'
          }
        </p>
      </div>

      {/* Placeholder for main display */}
      <div className="card p-6">
        <div className="text-center text-text">Tuner display will go here</div>
      </div>

      {/* String reference */}
      <div className="card p-6">
        <h3 className="text-lg font-semibold text-text mb-4">Standard Tuning (EADGBE)</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { string: '6th (Low E)', note: 'E2', freq: '82.4 Hz' },
            { string: '5th (A)', note: 'A2', freq: '110.0 Hz' },
            { string: '4th (D)', note: 'D3', freq: '146.8 Hz' },
            { string: '3rd (G)', note: 'G3', freq: '196.0 Hz' },
            { string: '2nd (B)', note: 'B3', freq: '246.9 Hz' },
            { string: '1st (High E)', note: 'E4', freq: '329.6 Hz' },
          ].map((item) => (
            <div key={item.string} className="text-center p-3 bg-surface/50 rounded-lg">
              <div className="font-semibold text-text">{item.note}</div>
              <div className="text-sm text-text/70">{item.string}</div>
              <div className="text-xs text-text/50 font-mono">{item.freq}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}