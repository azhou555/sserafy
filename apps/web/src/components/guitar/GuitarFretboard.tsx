import React from 'react'
import { clsx } from '../../utils/clsx'
import { getAudioSynthesizer } from '../../utils/audioSynthesis'

export interface StringState {
  stringNumber: number // 1-6, where 1 is high E, 6 is low E
  isActive?: boolean
  isInTune?: boolean
  isHighlighted?: boolean
}

export interface FretMarker {
  stringNumber: number
  fretNumber: number
  isActive?: boolean
  label?: string
}

export interface GuitarFretboardProps {
  strings?: StringState[]
  fretMarkers?: FretMarker[]
  activeString?: number
  className?: string
  showFretNumbers?: boolean
  numberOfFrets?: number
  onStringClick?: (stringNumber: number) => void
}

const STANDARD_TUNING = ['E', 'B', 'G', 'D', 'A', 'E'] // High to Low (1-6)

export const GuitarFretboard: React.FC<GuitarFretboardProps> = ({
  strings = [],
  fretMarkers: _fretMarkers = [],
  activeString,
  className,
  showFretNumbers: _showFretNumbers = true,
  numberOfFrets = 12,
  onStringClick
}) => {
  const getStringState = (stringNumber: number): StringState => {
    return strings.find(s => s.stringNumber === stringNumber) || { stringNumber }
  }

  const getStringColor = (stringNumber: number): string => {
    const stringState = getStringState(stringNumber)
    
    if (stringState.isActive || activeString === stringNumber) {
      if (stringState.isInTune) return '#22c55e' // green
      return '#bf6942' // primary
    }
    
    return '#8b5a3c' // brown for inactive
  }

  const handleStringClick = async (stringNumber: number) => {
    // Play the note for this string
    try {
      const synth = getAudioSynthesizer()
      await synth.playGuitarString(stringNumber, 1500)
    } catch (error) {
      console.error('Failed to play string note:', error)
    }
    
    // Call the external click handler if provided
    onStringClick?.(stringNumber)
  }

  return (
    <div className={clsx('guitar-fretboard flex flex-col h-full', className)}>
      {/* Guitar head with tuning pegs */}
      <div className="mb-3">
        <div className="bg-surface border border-border rounded-t-lg p-2 mx-auto" style={{ width: '237.5px' }}>
          <div className="relative">
            {/* Headstock */}
            <div className="bg-gradient-to-b from-surface to-surface/80 rounded-lg p-2 border border-border/50">
              <div className="flex justify-between items-center">
                {/* Left tuning pegs (strings 6, 5, 4) */}
                <div className="flex flex-col gap-2">
                  {[6, 5, 4].map(stringNum => (
                    <div key={`left-peg-${stringNum}`} className="flex items-center gap-1">
                      <div 
                        className="w-6 h-6 rounded-full border-2 border-border bg-surface hover:bg-surface/80 cursor-pointer transition-colors flex items-center justify-center"
                        onClick={() => handleStringClick(stringNum)}
                        title={`Play ${STANDARD_TUNING[stringNum - 1]} (String ${stringNum})`}
                      >
                        <div className="w-2 h-2 rounded-full bg-text/30"></div>
                      </div>
                      <div className="text-xs text-text/60 w-3">{stringNum}</div>
                    </div>
                  ))}
                </div>
                
                {/* Center headstock decoration */}
                <div className="text-text/40 text-xs font-bold px-2">
                  TUNER
                </div>
                
                {/* Right tuning pegs (strings 3, 2, 1) */}
                <div className="flex flex-col gap-2">
                  {[3, 2, 1].map(stringNum => (
                    <div key={`right-peg-${stringNum}`} className="flex items-center gap-1">
                      <div className="text-xs text-text/60 w-3">{stringNum}</div>
                      <div 
                        className="w-6 h-6 rounded-full border-2 border-border bg-surface hover:bg-surface/80 cursor-pointer transition-colors flex items-center justify-center"
                        onClick={() => handleStringClick(stringNum)}
                        title={`Play ${STANDARD_TUNING[stringNum - 1]} (String ${stringNum})`}
                      >
                        <div className="w-2 h-2 rounded-full bg-text/30"></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Fretboard section */}
      <div className="flex-1 flex flex-col justify-center">
        {/* String info above fretboard */}
        <div className="mb-2">
          {/* String numbers */}
          <div className="flex justify-around px-2 mb-1">
            {Array.from({ length: 6 }, (_, i) => {
              const stringNumber = 6 - i
              return (
                <div key={`string-num-${stringNumber}`} className="text-xs text-text/60 font-semibold text-center w-6">
                  {stringNumber}
                </div>
              )
            })}
          </div>

          {/* String labels */}
          <div className="flex justify-around px-2">
            {Array.from({ length: 6 }, (_, i) => {
              const stringNumber = 6 - i
              return (
                <div
                  key={`string-label-${stringNumber}`}
                  className={clsx(
                    'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold cursor-pointer transition-colors hover:scale-110',
                    activeString === stringNumber 
                      ? 'bg-primary text-white' 
                      : 'bg-surface border border-border text-text hover:bg-surface/80'
                  )}
                  onClick={() => handleStringClick(stringNumber)}
                  title={`Play ${STANDARD_TUNING[stringNumber - 1]} (String ${stringNumber})`}
                >
                  {STANDARD_TUNING[stringNumber - 1]}
                </div>
              )
            })}
          </div>
        </div>

        {/* Main fretboard - contained and sized properly */}
        <div className="bg-surface border border-border rounded p-2 mx-auto" style={{ width: '237.5px', height: '280px' }}>
          <div className="relative w-full h-full">
            {/* Fret lines */}
            {Array.from({ length: numberOfFrets + 1 }, (_, i) => (
              <div
                key={`fret-${i}`}
                className={clsx(
                  'absolute left-0 right-0 border-t',
                  i === 0 ? 'border-t-2 border-text' : 'border-t border-border/60'
                )}
                style={{ top: `${(i * 100) / numberOfFrets}%` }}
              />
            ))}
            
            {/* Strings */}
            <div className="absolute inset-0 flex justify-around items-stretch px-2">
              {Array.from({ length: 6 }, (_, i) => {
                const stringNumber = 6 - i
                return (
                  <div
                    key={`string-${stringNumber}`}
                    className="h-full"
                    style={{ 
                      width: `${stringNumber === 6 ? 2.5 : stringNumber === 5 ? 2 : stringNumber === 4 ? 1.5 : 1}px`,
                      backgroundColor: getStringColor(stringNumber),
                      opacity: activeString === stringNumber ? 1 : 0.7
                    }}
                  />
                )
              })}
            </div>
            
            {/* Fret markers */}
            {[3, 5, 7, 9, 12].filter(fret => fret <= numberOfFrets).map(fret => (
              <div
                key={`marker-${fret}`}
                className="absolute w-1.5 h-1.5 bg-primary/50 rounded-full left-1/2 transform -translate-x-1/2"
                style={{ top: `${((fret * 100) / numberOfFrets) - 2}%` }}
              />
            ))}
          </div>
        </div>
      </div>
      
      {/* Legend at bottom */}
      <div className="mt-3 px-2">
        <div className="flex items-center justify-center gap-3 text-xs text-text/70">
          <div className="flex items-center gap-1">
            <div className="w-3 h-0.5 bg-primary rounded"></div>
            <span>Active</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-0.5 bg-green-500 rounded"></div>
            <span>In Tune</span>
          </div>
        </div>
      </div>
    </div>
  )
}