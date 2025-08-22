import { useState, useEffect, useCallback, useRef } from 'react'
import { useMicrophone } from './useMicrophone'
import { detectPitch, hasSignal } from '../utils/audioUtils'
import { analyzeTuning, isValidGuitarFrequency, TuningResult } from '../utils/musicUtils'

export interface TunerState {
  isActive: boolean
  frequency: number | null
  tuningResult: TuningResult | null
  confidence: number
  isProcessing: boolean
}

export interface UseTunerReturn extends TunerState {
  isListening: boolean
  startTuning: () => Promise<void>
  stopTuning: () => void
  microphoneState: ReturnType<typeof useMicrophone>
}

const ANALYSIS_INTERVAL = 100 // ms - slower for more accuracy
const CONFIDENCE_THRESHOLD = 0.8 // Higher for better accuracy
const FREQUENCY_SMOOTHING = 0.15 // Much more smoothing for stability

export function useTuner(): UseTunerReturn {
  const microphone = useMicrophone()
  const [isActive, setIsActive] = useState(false)
  const [frequency, setFrequency] = useState<number | null>(null)
  const [tuningResult, setTuningResult] = useState<TuningResult | null>(null)
  const [confidence, setConfidence] = useState(0)
  const [isProcessing, setIsProcessing] = useState(false)
  const [isListening, setIsListening] = useState(false)

  // Refs for animation frame and smoothing
  const analysisIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastFrequencyRef = useRef<number | null>(null)
  const confidenceHistoryRef = useRef<number[]>([])
  const activeProcessorRef = useRef<any>(null) // Store the active processor directly
  const lastGoodReadingRef = useRef<{ frequency: number; tuningResult: any; confidence: number; timestamp: number } | null>(null)
  const noSignalCountRef = useRef<number>(0)

  const analyzeAudio = useCallback(() => {
    const processor = activeProcessorRef.current
    
    if (!processor || typeof processor.isInitialized !== 'function' || !processor.isInitialized()) {
      return
    }

    try {
      setIsProcessing(true)
      
      // Get audio data
      const samples = processor.getTimeDomainData()
      const sampleRate = processor.getSampleRate()

      
      const hasAudioSignal = hasSignal(samples, 0.005) // Higher threshold for cleaner signal
      
      if (!hasAudioSignal) {
        noSignalCountRef.current++
        
        // Sustain the last good reading for longer (about 5 seconds)
        const sustainDuration = 50 // 50 cycles * 100ms = 5 seconds
        if (lastGoodReadingRef.current && noSignalCountRef.current < sustainDuration) {
          const lastReading = lastGoodReadingRef.current
          // Gradually fade confidence
          const fadeRatio = 1 - (noSignalCountRef.current / sustainDuration)
          setConfidence(lastReading.confidence * fadeRatio)
          setIsProcessing(false)
          return
        }
        
        // Clear display after sustain period
        setFrequency(null)
        setTuningResult(null)
        setConfidence(0)
        lastGoodReadingRef.current = null
        setIsProcessing(false)
        return
      }
      
      // Reset no-signal counter when we have audio
      noSignalCountRef.current = 0

      const detectedFrequency = detectPitch(samples, sampleRate)
      
      if (detectedFrequency && isValidGuitarFrequency(detectedFrequency)) {
        
        // Apply frequency smoothing
        let smoothedFrequency = detectedFrequency
        if (lastFrequencyRef.current) {
          smoothedFrequency = lastFrequencyRef.current * FREQUENCY_SMOOTHING + 
                             detectedFrequency * (1 - FREQUENCY_SMOOTHING)
        }
        lastFrequencyRef.current = smoothedFrequency

        // Calculate confidence based on frequency stability
        const currentFreq = smoothedFrequency
        const freqHistory = confidenceHistoryRef.current
        
        // Check frequency stability - require very consistent readings for accuracy
        let stabilityScore = 1.0
        if (freqHistory.length > 0) {
          const lastFreq = freqHistory[freqHistory.length - 1]
          const freqDiff = Math.abs(currentFreq - lastFreq) / currentFreq
          stabilityScore = Math.max(0, 1 - freqDiff * 50) // Much stricter penalty for frequency jumps
        }
        
        freqHistory.push(currentFreq)
        if (freqHistory.length > 20) { // Much longer history for accuracy
          freqHistory.shift()
        }
        
        // Calculate average stability
        let avgStability = stabilityScore
        if (freqHistory.length >= 10) { // Require more samples for accuracy
          let totalStability = 0
          for (let i = 1; i < freqHistory.length; i++) {
            const diff = Math.abs(freqHistory[i] - freqHistory[i-1]) / freqHistory[i]
            totalStability += Math.max(0, 1 - diff * 50) // Much stricter for accuracy
          }
          avgStability = totalStability / (freqHistory.length - 1)
        }

        if (avgStability >= CONFIDENCE_THRESHOLD) {
          const tuning = analyzeTuning(smoothedFrequency)
          
          // Store this as a good reading for sustaining
          lastGoodReadingRef.current = {
            frequency: smoothedFrequency,
            tuningResult: tuning,
            confidence: avgStability,
            timestamp: Date.now()
          }
          
          setFrequency(smoothedFrequency)
          setTuningResult(tuning)
          setConfidence(avgStability)
        } else {
          setConfidence(avgStability)
        }
      } else {
        // Clear history when no valid frequency detected
        confidenceHistoryRef.current = []
        setFrequency(null)
        setTuningResult(null)
        setConfidence(0)
      }
    } catch (error) {
      console.error('💥 Error analyzing audio:', error)
    } finally {
      setIsProcessing(false)
    }
  }, [microphone.audioProcessor, microphone.isActive, isActive])

  const stopTuning = useCallback(() => {
    setIsActive(false)
    setIsListening(false)
    
    // Stop the processor if available
    const processor = activeProcessorRef.current || microphone.audioProcessor
    if (processor && processor.stopProcessing) {
      processor.stopProcessing()
    }

    // Clear analysis loop
    if (analysisIntervalRef.current) {
      clearInterval(analysisIntervalRef.current)
      analysisIntervalRef.current = null
    }

    // Clear processor ref
    activeProcessorRef.current = null

    // Reset state
    setFrequency(null)
    setTuningResult(null)
    setConfidence(0)
    setIsProcessing(false)
    lastFrequencyRef.current = null
    confidenceHistoryRef.current = []
    lastGoodReadingRef.current = null
    noSignalCountRef.current = 0
  }, [microphone])

  const startTuning = useCallback(async () => {
    if (isActive) {
      stopTuning()
      return
    }

    try {
      const processor = await microphone.requestPermission()
      
      if (microphone.error) {
        throw new Error(`Microphone error: ${microphone.error.message}`)
      }
      
      const activeProcessor = processor || microphone.audioProcessor
      
      if (!activeProcessor || typeof activeProcessor.isInitialized !== 'function' || !activeProcessor.isInitialized()) {
        throw new Error('AudioProcessor not available or not initialized')
      }
      
      activeProcessorRef.current = activeProcessor
      
      setIsListening(true)
      setIsActive(true)
      activeProcessor.startProcessing()
      
      if (!activeProcessorRef.current) {
        throw new Error('Processor not available in ref when starting interval')
      }
      
      const analysisWrapper = () => analyzeAudio()
      analysisIntervalRef.current = setInterval(analysisWrapper, ANALYSIS_INTERVAL)
      analysisWrapper() // Test immediately
      
    } catch (error) {
      setIsListening(false)
      setIsActive(false)
      activeProcessorRef.current = null
      
      if (analysisIntervalRef.current) {
        clearInterval(analysisIntervalRef.current)
        analysisIntervalRef.current = null
      }
    }
  }, [microphone, analyzeAudio, isActive, stopTuning])

  // Monitor for microphone errors and stop tuner if needed
  useEffect(() => {
    if (isActive && microphone.state === 'error') {
      stopTuning()
    }
  }, [isActive, microphone.state, stopTuning])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (analysisIntervalRef.current) {
        clearInterval(analysisIntervalRef.current)
      }
    }
  }, [])

  return {
    isActive,
    frequency,
    tuningResult,
    confidence,
    isProcessing,
    isListening,
    startTuning,
    stopTuning,
    microphoneState: microphone,
  }
}