// Audio processing utilities for the guitar tuner

export interface AudioConfig {
  sampleRate: number
  bufferSize: number
  fftSize: number
}

export const DEFAULT_AUDIO_CONFIG: AudioConfig = {
  sampleRate: 44100,
  bufferSize: 8192,
  fftSize: 8192,
}

export class AudioProcessor {
  private audioContext: AudioContext | null = null
  private mediaStream: MediaStream | null = null
  private sourceNode: MediaStreamAudioSourceNode | null = null
  private analyserNode: AnalyserNode | null = null
  private dataArray: Float32Array | null = null
  private isProcessing = false

  async initialize(config: AudioConfig = DEFAULT_AUDIO_CONFIG): Promise<void> {
    try {
      console.log('🎵 Starting AudioProcessor initialization...')
      
      // Check if AudioContext is supported
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioContextClass) {
        throw new Error('Web Audio API not supported in this browser')
      }
      console.log('✅ AudioContext class available')

      // Create audio context without sampleRate constraint to use browser default
      // This prevents sample rate mismatch issues with MediaStream
      console.log('🔧 Creating AudioContext with browser default sampleRate')
      this.audioContext = new AudioContextClass()
      console.log('✅ AudioContext created with default settings')

      console.log('🔊 AudioContext state:', this.audioContext.state)
      console.log('🔊 AudioContext sampleRate:', this.audioContext.sampleRate)

      // Resume context if suspended (browser autoplay policy)
      if (this.audioContext.state === 'suspended') {
        console.log('🔄 AudioContext suspended, attempting to resume...')
        await this.audioContext.resume()
        console.log('✅ AudioContext resumed, new state:', this.audioContext.state)
      }

      // Check if context is running
      if (this.audioContext.state !== 'running') {
        const errorMsg = this.audioContext.state === 'suspended' 
          ? 'AudioContext is suspended. User interaction required. Please click "Start Tuning" again.'
          : `AudioContext failed to start. State: ${this.audioContext.state}`
        console.error('❌ AudioContext not running:', errorMsg)
        throw new Error(errorMsg)
      }
      console.log('✅ AudioContext is running')

      // Get microphone access - use the same sample rate as AudioContext
      console.log('🎤 Requesting microphone access...')
      const actualSampleRate = this.audioContext.sampleRate
      console.log('🔧 Using AudioContext sampleRate for getUserMedia:', actualSampleRate)
      
      // Check if running on HTTP localhost and warn
      if (location.protocol === 'http:' && location.hostname === 'localhost') {
        console.warn('⚠️ HTTP localhost detected. If microphone fails, you may need to:')
        console.warn('   1. Enable chrome://flags/#unsafely-treat-insecure-origin-as-secure')
        console.warn('   2. Add "http://localhost:3000" to the list')
        console.warn('   3. Or switch to HTTPS for production')
      }
      
      try {
        console.log('🔧 Trying advanced audio constraints with matching sampleRate')
        console.log('🎤 About to call getUserMedia - permission prompt should appear now!')
        
        // Add timeout to prevent hanging
        const getUserMediaPromise = navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            sampleRate: actualSampleRate,
          },
        })
        
        const timeoutPromise = new Promise<MediaStream>((_, reject) => {
          setTimeout(() => reject(new Error('getUserMedia timeout after 5 seconds - browser may not show permission prompt')), 5000)
        })
        
        this.mediaStream = await Promise.race([getUserMediaPromise, timeoutPromise])
        console.log('✅ Got media stream with advanced constraints')
      } catch (streamError) {
        console.warn('⚠️ Failed with advanced audio constraints, trying basic constraints:', streamError)
        console.log('🔍 Error details:', {
          name: (streamError as any)?.name,
          message: (streamError as any)?.message,
          code: (streamError as any)?.code
        })
        
        // Fallback: try with minimal constraints (no sampleRate specified)
        console.log('🎤 Trying basic getUserMedia - permission prompt should appear now!')
        try {
          const basicGetUserMediaPromise = navigator.mediaDevices.getUserMedia({
            audio: true
          })
          
          const basicTimeoutPromise = new Promise<MediaStream>((_, reject) => {
            setTimeout(() => reject(new Error('Basic getUserMedia timeout after 5 seconds - check browser permissions')), 5000)
          })
          
          this.mediaStream = await Promise.race([basicGetUserMediaPromise, basicTimeoutPromise])
          console.log('✅ Got media stream with basic constraints')
        } catch (basicError) {
          console.error('❌ Basic getUserMedia also failed:', basicError)
          console.log('🔍 Basic error details:', {
            name: (basicError as any)?.name,
            message: (basicError as any)?.message,
            code: (basicError as any)?.code
          })
          throw basicError
        }
      }

      // Verify we got a valid stream
      if (!this.mediaStream || this.mediaStream.getTracks().length === 0) {
        console.error('❌ Invalid media stream received')
        throw new Error('Failed to obtain valid audio stream')
      }
      
      const tracks = this.mediaStream.getTracks()
      console.log('✅ Media stream valid:', {
        trackCount: tracks.length,
        trackKind: tracks[0]?.kind,
        trackEnabled: tracks[0]?.enabled,
        trackReadyState: tracks[0]?.readyState
      })

      // Create audio nodes
      console.log('🔧 Creating audio nodes...')
      try {
        this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream)
        console.log('✅ MediaStreamSource created')
        
        // Log sample rate info for debugging
        const audioTrack = this.mediaStream.getAudioTracks()[0]
        const trackSettings = audioTrack?.getSettings()
        console.log('🔊 Sample rate comparison:', {
          audioContextSampleRate: this.audioContext.sampleRate,
          mediaStreamSampleRate: trackSettings?.sampleRate || 'unknown'
        })
        
        this.analyserNode = this.audioContext.createAnalyser()
        console.log('✅ AnalyserNode created')
      } catch (nodeError) {
        console.error('❌ Failed to create audio nodes:', nodeError)
        throw nodeError
      }
      
      // Configure analyser with safe values
      console.log('🔧 Configuring analyser...')
      const safeFFTSize = Math.min(config.fftSize, 8192)
      this.analyserNode.fftSize = safeFFTSize
      this.analyserNode.smoothingTimeConstant = 0.3
      this.analyserNode.minDecibels = -90
      this.analyserNode.maxDecibels = -10
      console.log('✅ Analyser configured:', {
        fftSize: safeFFTSize,
        frequencyBinCount: this.analyserNode.frequencyBinCount
      })

      // Connect nodes
      console.log('🔗 Connecting audio nodes...')
      try {
        this.sourceNode.connect(this.analyserNode)
        console.log('✅ Audio nodes connected')
      } catch (connectError) {
        console.error('❌ Failed to connect audio nodes:', connectError)
        throw connectError
      }

      // Initialize data array
      console.log('📊 Initializing data array...')
      this.dataArray = new Float32Array(this.analyserNode.frequencyBinCount)
      console.log('✅ Data array initialized, length:', this.dataArray.length)

      console.log('🎉 AudioProcessor initialized successfully!', {
        sampleRate: this.audioContext.sampleRate,
        fftSize: this.analyserNode.fftSize,
        bufferLength: this.dataArray.length
      })

    } catch (error) {
      console.error('💥 AudioProcessor initialization failed:', error)
      // Clean up on error
      this.dispose()
      throw error
    }
  }

  getTimeDomainData(): Float32Array {
    if (!this.analyserNode || !this.dataArray) {
      throw new Error('AudioProcessor not initialized')
    }
    
    this.analyserNode.getFloatTimeDomainData(this.dataArray)
    return new Float32Array(this.dataArray)
  }

  getFrequencyData(): Float32Array {
    if (!this.analyserNode || !this.dataArray) {
      throw new Error('AudioProcessor not initialized')
    }
    
    this.analyserNode.getFloatFrequencyData(this.dataArray)
    return new Float32Array(this.dataArray)
  }

  getSampleRate(): number {
    return this.audioContext?.sampleRate || DEFAULT_AUDIO_CONFIG.sampleRate
  }

  isInitialized(): boolean {
    return this.audioContext !== null && this.analyserNode !== null
  }

  startProcessing(): void {
    this.isProcessing = true
  }

  stopProcessing(): void {
    this.isProcessing = false
  }

  isActivelyProcessing(): boolean {
    return this.isProcessing
  }

  dispose(): void {
    this.stopProcessing()
    
    if (this.sourceNode) {
      this.sourceNode.disconnect()
      this.sourceNode = null
    }
    
    if (this.analyserNode) {
      this.analyserNode.disconnect()
      this.analyserNode = null
    }
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop())
      this.mediaStream = null
    }
    
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }
    
    this.dataArray = null
  }
}

// Improved autocorrelation-based pitch detection for guitar accuracy
export function detectPitch(samples: Float32Array, sampleRate: number): number | null {
  // More precise guitar frequency range
  const MIN_FREQUENCY = 75   // Just below low E (82.4 Hz)
  const MAX_FREQUENCY = 400  // Just above high E (329.6 Hz) - avoid harmonics

  const minPeriod = Math.floor(sampleRate / MAX_FREQUENCY)
  const maxPeriod = Math.floor(sampleRate / MIN_FREQUENCY)
  
  // Apply windowing to reduce artifacts
  const windowedSamples = applyHannWindow(samples)
  
  // Multi-pass autocorrelation for better accuracy
  let bestCorrelation = 0
  let bestPeriod = 0
  // let correlationCount = 0
  
  // First pass: find rough best period
  for (let period = minPeriod; period <= maxPeriod; period++) {
    let correlation = 0
    let normalizer = 0
    
    for (let i = 0; i < windowedSamples.length - period; i++) {
      correlation += windowedSamples[i] * windowedSamples[i + period]
      normalizer += windowedSamples[i] * windowedSamples[i]
    }
    
    if (normalizer > 0) {
      correlation /= normalizer
    }
    
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation
      bestPeriod = period
    }
    // correlationCount++
  }
  
  // Second pass: refine around the best period with sub-sample precision
  if (bestPeriod > 0) {
    const searchRange = Math.max(2, Math.floor(bestPeriod * 0.02)) // 2% range
    let refinedBestCorr = bestCorrelation
    let refinedBestPeriod = bestPeriod
    
    for (let offset = -searchRange; offset <= searchRange; offset++) {
      const testPeriod = bestPeriod + offset
      if (testPeriod < minPeriod || testPeriod > maxPeriod) continue
      
      let correlation = 0
      let normalizer = 0
      
      for (let i = 0; i < windowedSamples.length - testPeriod; i++) {
        correlation += windowedSamples[i] * windowedSamples[i + testPeriod]
        normalizer += windowedSamples[i] * windowedSamples[i]
      }
      
      if (normalizer > 0) {
        correlation /= normalizer
        if (correlation > refinedBestCorr) {
          refinedBestCorr = correlation
          refinedBestPeriod = testPeriod
        }
      }
    }
    
    bestCorrelation = refinedBestCorr
    bestPeriod = refinedBestPeriod
  }
  
  
  // Higher threshold for better accuracy
  if (bestCorrelation < 0.6 || bestPeriod === 0) {
    return null
  }
  
  // Parabolic interpolation for sub-sample accuracy
  const frequency = parabolicInterpolation(windowedSamples, bestPeriod, sampleRate)
  
  // Sanity check
  if (frequency < MIN_FREQUENCY || frequency > MAX_FREQUENCY) {
    return null
  }
  
  return frequency
}

function applyHannWindow(samples: Float32Array): Float32Array {
  const windowed = new Float32Array(samples.length)
  const N = samples.length
  
  for (let i = 0; i < N; i++) {
    const window = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1))
    windowed[i] = samples[i] * window
  }
  
  return windowed
}

function parabolicInterpolation(samples: Float32Array, period: number, sampleRate: number): number {
  // Simple parabolic interpolation around the peak
  if (period <= 0 || period >= samples.length - 1) {
    return sampleRate / period
  }
  
  const y1 = autocorrelationAtPeriod(samples, period - 1)
  const y2 = autocorrelationAtPeriod(samples, period)
  const y3 = autocorrelationAtPeriod(samples, period + 1)
  
  const x0 = (y3 - y1) / (2 * (2 * y2 - y1 - y3))
  const adjustedPeriod = period + x0
  
  return sampleRate / adjustedPeriod
}

function autocorrelationAtPeriod(samples: Float32Array, period: number): number {
  let correlation = 0
  let normalizer = 0
  
  for (let i = 0; i < samples.length - period; i++) {
    correlation += samples[i] * samples[i + period]
    normalizer += samples[i] * samples[i]
  }
  
  return normalizer > 0 ? correlation / normalizer : 0
}

// Audio level detection for visual feedback
export function getAudioLevel(samples: Float32Array): number {
  let sum = 0
  for (let i = 0; i < samples.length; i++) {
    sum += samples[i] * samples[i]
  }
  return Math.sqrt(sum / samples.length)
}

// Check if audio input has sufficient signal
export function hasSignal(samples: Float32Array, threshold = 0.001): boolean {
  return getAudioLevel(samples) > threshold
}