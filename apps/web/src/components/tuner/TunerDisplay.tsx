import React from 'react'
import { TuningResult, formatFrequency, formatCents, getTuningStatus } from '../../utils/musicUtils'
import { clsx } from '../../utils/clsx'

interface TunerDisplayProps {
  tuningResult: TuningResult | null
  frequency: number | null
  isListening: boolean
  className?: string
}

export const TunerDisplay: React.FC<TunerDisplayProps> = ({
  tuningResult,
  frequency,
  isListening,
  className
}) => {
  const getStatusColor = () => {
    if (!tuningResult) return 'text-text/60'
    
    if (tuningResult.isInTune) return 'text-green-500'
    if (Math.abs(tuningResult.cents) > 30) return 'text-red-500'
    return 'text-yellow-500'
  }

  const getBackgroundColor = () => {
    if (!tuningResult) return 'bg-surface'
    
    if (tuningResult.isInTune) return 'bg-green-500/10'
    if (Math.abs(tuningResult.cents) > 30) return 'bg-red-500/10'
    return 'bg-yellow-500/10'
  }

  return (
    <div className={clsx('text-center space-y-4', className)}>
      {/* Main display card */}
      <div className={clsx(
        'card p-6 transition-colors duration-300',
        getBackgroundColor()
      )}>
        {/* Note name and string */}
        <div className="space-y-2">
          {tuningResult ? (
            <>
              <div className="text-6xl font-bold text-text">
                {tuningResult.targetString.note}
                <span className="text-2xl text-text/60">
                  {tuningResult.targetString.octave}
                </span>
              </div>
              <div className="text-lg text-text/80">
                {tuningResult.targetString.name}
              </div>
            </>
          ) : (
            <>
              <div className="text-6xl font-bold text-text/40">--</div>
              <div className="text-lg text-text/60">
                {isListening ? 'Listening...' : 'Start tuning'}
              </div>
            </>
          )}
        </div>

        {/* Tuning status */}
        <div className={clsx('text-xl font-semibold mt-4', getStatusColor())}>
          {tuningResult ? getTuningStatus(tuningResult) : (isListening ? 'Play a note' : 'Tap to start')}
        </div>

        {/* Cents deviation */}
        {tuningResult && (
          <div className="text-lg text-text/80 mt-2">
            {formatCents(tuningResult.cents)}
          </div>
        )}
      </div>

      {/* Technical info */}
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div className="card p-3">
          <div className="text-text/60">Detected</div>
          <div className="font-mono text-text">
            {frequency ? formatFrequency(frequency) : '--'}
          </div>
        </div>
        
        <div className="card p-3">
          <div className="text-text/60">Target</div>
          <div className="font-mono text-text">
            {tuningResult ? formatFrequency(tuningResult.targetString.frequency) : '--'}
          </div>
        </div>
      </div>
    </div>
  )
}