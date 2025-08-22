import React from 'react'
import { TuningResult } from '../../utils/musicUtils'
import { clsx } from '../../utils/clsx'

interface TunerGaugeProps {
  tuningResult: TuningResult | null
  className?: string
}

export const TunerGauge: React.FC<TunerGaugeProps> = ({ tuningResult, className }) => {
  // Calculate needle position based on color zone layout
  const getNeedleRotation = (cents: number): number => {
    if (!cents) return 0
    
    // Clamp to display range
    const clampedCents = Math.max(-50, Math.min(50, cents))
    
    // Map cents to percentage position based on color zone layout
    let percentage: number
    if (clampedCents <= -25) {
      // Red zone (flat): -50 to -25 cents -> 0% to 25%
      percentage = ((clampedCents + 50) / 25) * 25
    } else if (clampedCents <= -5) {
      // Yellow zone (slightly flat): -25 to -5 cents -> 25% to 45%
      percentage = 25 + ((clampedCents + 25) / 20) * 20
    } else if (clampedCents <= 5) {
      // Green zone (in tune): -5 to +5 cents -> 45% to 55%
      percentage = 45 + ((clampedCents + 5) / 10) * 10
    } else if (clampedCents <= 25) {
      // Yellow zone (slightly sharp): +5 to +25 cents -> 55% to 75%
      percentage = 55 + ((clampedCents - 5) / 20) * 20
    } else {
      // Red zone (sharp): +25 to +50 cents -> 75% to 100%
      percentage = 75 + ((clampedCents - 25) / 25) * 25
    }
    
    // Convert percentage to rotation angle (-90 to +90 degrees for semicircle)
    return (percentage - 50) * 1.8 // 1.8 degrees per percent (90/50)
  }
  
  const rotation = tuningResult ? getNeedleRotation(tuningResult.cents) : 0

  return (
    <div className={clsx('relative w-full h-32 mx-auto max-w-sm', className)}>
      {/* Gauge background */}
      <div className="absolute inset-0 rounded-t-full border-4 border-border bg-surface overflow-hidden">
        {/* Color zones based on tuning thresholds */}
        <div className="absolute inset-0 flex">
          {/* Red zone (very flat: -50 to -25 cents) */}
          <div className="bg-red-500/20" style={{ width: '25%' }} />
          {/* Yellow zone (slightly flat: -25 to -5 cents) */}
          <div className="bg-yellow-500/20" style={{ width: '20%' }} />
          {/* Green zone (in tune: -5 to +5 cents) */}
          <div className="bg-green-500/20" style={{ width: '10%' }} />
          {/* Yellow zone (slightly sharp: +5 to +25 cents) */}
          <div className="bg-yellow-500/20" style={{ width: '20%' }} />
          {/* Red zone (very sharp: +25 to +50 cents) */}
          <div className="bg-red-500/20" style={{ width: '25%' }} />
        </div>

        {/* Tick marks */}
        <div className="absolute inset-0">
          {/* Major ticks at important thresholds */}
          {[
            { cents: -50, position: 0 },
            { cents: -25, position: 25 },
            { cents: -5, position: 45 },
            { cents: 0, position: 50 },
            { cents: 5, position: 55 },
            { cents: 25, position: 75 },
            { cents: 50, position: 100 }
          ].map(({ cents, position }) => (
            <div
              key={cents}
              className="absolute top-0 w-0.5 h-6 bg-text"
              style={{
                left: `${position}%`,
                transformOrigin: 'bottom center',
              }}
            />
          ))}
          
          {/* Minor ticks at 10-cent intervals */}
          {[
            { cents: -40, position: 12.5 },
            { cents: -30, position: 25 },
            { cents: -20, position: 37.5 },
            { cents: -10, position: 50 },
            { cents: 10, position: 62.5 },
            { cents: 20, position: 75 },
            { cents: 30, position: 87.5 },
            { cents: 40, position: 100 }
          ].map(({ cents, position }) => (
            <div
              key={cents}
              className="absolute top-0 w-0.5 h-4 bg-text/60"
              style={{
                left: `${position}%`,
                transformOrigin: 'bottom center',
              }}
            />
          ))}
        </div>

        {/* Center line */}
        <div className="absolute top-0 left-1/2 w-0.5 h-8 bg-text transform -translate-x-0.5" />
      </div>

      {/* Needle */}
      <div className="absolute bottom-0 left-1/2 w-1 h-24 transform -translate-x-0.5">
        <div
          className={clsx(
            'w-full h-full bg-primary origin-bottom transition-transform duration-200',
            'relative'
          )}
          style={{
            transform: `rotate(${rotation}deg)`,
          }}
        >
          {/* Needle tip */}
          <div className="absolute -top-1 left-1/2 w-3 h-3 bg-primary rounded-full transform -translate-x-1/2" />
        </div>
      </div>

      {/* Center pivot */}
      <div className="absolute bottom-0 left-1/2 w-4 h-4 bg-primary rounded-full transform -translate-x-1/2 translate-y-1/2 z-10 border-2 border-surface" />

      {/* Labels */}
      <div className="absolute -bottom-6 left-0 text-xs text-text/60">Flat</div>
      <div className="absolute -bottom-6 left-1/2 transform -translate-x-1/2 text-xs text-text/60">0¢</div>
      <div className="absolute -bottom-6 right-0 text-xs text-text/60">Sharp</div>
    </div>
  )
}