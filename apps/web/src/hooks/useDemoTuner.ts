import { useState, useEffect, useRef } from 'react'
import { TuningResult, analyzeTuning, generateTestFrequencies } from '../utils/musicUtils'
import { getAudioSynthesizer } from '../utils/audioSynthesis'

export interface DemoTunerState {
  isActive: boolean
  frequency: number | null
  tuningResult: TuningResult | null
  confidence: number
}

export interface UseDemoTunerReturn extends DemoTunerState {
  startDemo: () => void
  stopDemo: () => void
  nextFrequency: () => void
}

export function useDemoTuner(): UseDemoTunerReturn {
  const [isActive, setIsActive] = useState(false)
  const [frequency, setFrequency] = useState<number | null>(null)
  const [tuningResult, setTuningResult] = useState<TuningResult | null>(null)
  const [confidence] = useState(0.8) // Fixed confidence for demo
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const frequenciesRef = useRef<number[]>([])
  const currentIndexRef = useRef(0)

  const testFrequencies = generateTestFrequencies()

  const nextFrequency = () => {
    if (frequenciesRef.current.length === 0) {
      frequenciesRef.current = [...testFrequencies]
      currentIndexRef.current = 0
    }

    const freq = frequenciesRef.current[currentIndexRef.current]
    currentIndexRef.current = (currentIndexRef.current + 1) % frequenciesRef.current.length

    setFrequency(freq)
    setTuningResult(analyzeTuning(freq))

    // Play the audio tone
    const synthesizer = getAudioSynthesizer()
    if (synthesizer.isSupported && isActive) {
      synthesizer.playFrequency(freq, 2500) // Play for 2.5 seconds
    }
  }

  const startDemo = async () => {
    setIsActive(true)
    
    // Initialize audio context on user interaction
    const synthesizer = getAudioSynthesizer()
    if (synthesizer.isSupported) {
      try {
        await synthesizer.resumeContext()
        console.log('🎵 Audio context ready for demo mode')
      } catch (error) {
        console.warn('Could not initialize audio context:', error)
      }
    }
    
    nextFrequency()
    
    // Auto-cycle through frequencies every 3 seconds
    intervalRef.current = setInterval(nextFrequency, 3000)
  }

  const stopDemo = () => {
    setIsActive(false)
    setFrequency(null)
    setTuningResult(null)
    
    // Stop any playing audio
    const synthesizer = getAudioSynthesizer()
    synthesizer.stopNote()
    
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
      // Stop any playing audio when component unmounts
      const synthesizer = getAudioSynthesizer()
      synthesizer.stopNote()
    }
  }, [])

  return {
    isActive,
    frequency,
    tuningResult,
    confidence,
    startDemo,
    stopDemo,
    nextFrequency,
  }
}