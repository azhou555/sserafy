import * as tf from '@tensorflow/tfjs'

export interface PitchResult {
  frequency: number
  confidence: number
  note: string
  cents: number
  timestamp: number
}

export interface AudioAnalysisConfig {
  sampleRate: number
  bufferSize: number
  pitchThreshold: number // Minimum confidence for pitch detection
  updateInterval: number // Ms between analysis updates
}

const DEFAULT_CONFIG: AudioAnalysisConfig = {
  sampleRate: 44100,
  bufferSize: 1024,
  pitchThreshold: 0.7,
  updateInterval: 50 // 20 FPS
}

// Note frequencies (A4 = 440Hz)
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

export class AudioAnalysisService {
  private audioContext: AudioContext | null = null
  private mediaStream: MediaStream | null = null
  private analyserNode: AnalyserNode | null = null
  private crepeModel: tf.GraphModel | null = null
  private isInitialized = false
  private isAnalyzing = false
  private config: AudioAnalysisConfig = DEFAULT_CONFIG
  private onPitchDetected?: (result: PitchResult) => void

  constructor(config?: Partial<AudioAnalysisConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config }
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return

    try {
      // Initialize audio context
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.sampleRate
      })

      // Load CREPE model for pitch detection
      console.log('Loading CREPE model...')
      this.crepeModel = await tf.loadGraphModel('/models/crepe/model.json')
      console.log('CREPE model loaded successfully')

      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.config.sampleRate,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: false
        }
      })

      // Set up audio analysis chain
      const source = this.audioContext.createMediaStreamSource(this.mediaStream)
      this.analyserNode = this.audioContext.createAnalyser()
      this.analyserNode.fftSize = this.config.bufferSize * 2
      this.analyserNode.smoothingTimeConstant = 0.3
      
      source.connect(this.analyserNode)

      this.isInitialized = true
      console.log('Audio analysis service initialized')
    } catch (error) {
      console.error('Failed to initialize audio analysis:', error)
      throw new Error(`Audio initialization failed: ${error}`)
    }
  }

  async startAnalysis(onPitchDetected: (result: PitchResult) => void): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize()
    }

    if (this.isAnalyzing) {
      this.stopAnalysis()
    }

    this.onPitchDetected = onPitchDetected
    this.isAnalyzing = true

    // Start analysis loop
    this.analysisLoop()
    console.log('Audio analysis started')
  }

  stopAnalysis(): void {
    this.isAnalyzing = false
    this.onPitchDetected = undefined
    console.log('Audio analysis stopped')
  }

  private async analysisLoop(): Promise<void> {
    if (!this.isAnalyzing || !this.analyserNode || !this.crepeModel) return

    try {
      // Get audio data
      const bufferLength = this.analyserNode.frequencyBinCount
      const audioData = new Float32Array(bufferLength)
      this.analyserNode.getFloatTimeDomainData(audioData)

      // Perform pitch detection with CREPE
      const pitchResult = await this.detectPitchWithCREPE(audioData)
      
      if (pitchResult && pitchResult.confidence >= this.config.pitchThreshold) {
        this.onPitchDetected?.(pitchResult)
      }
    } catch (error) {
      console.error('Analysis loop error:', error)
    }

    // Schedule next analysis
    if (this.isAnalyzing) {
      setTimeout(() => this.analysisLoop(), this.config.updateInterval)
    }
  }

  private async detectPitchWithCREPE(audioData: Float32Array): Promise<PitchResult | null> {
    try {
      // Resample to 16kHz as expected by CREPE
      const resampledData = this.resample(audioData, this.config.sampleRate, 16000)
      
      // Create tensor from audio data
      const audioTensor = tf.tensor2d([resampledData], [1, resampledData.length])
      
      // Run CREPE inference
      const predictions = this.crepeModel!.predict(audioTensor) as tf.Tensor
      const predictionData = await predictions.data()
      
      // Find the bin with highest confidence
      let maxConfidence = 0
      let maxIndex = 0
      
      for (let i = 0; i < predictionData.length; i++) {
        if (predictionData[i] > maxConfidence) {
          maxConfidence = predictionData[i]
          maxIndex = i
        }
      }
      
      // Convert bin index to frequency
      const frequency = this.binToFrequency(maxIndex)
      const { note, cents } = this.frequencyToNote(frequency)
      
      // Clean up tensors
      audioTensor.dispose()
      predictions.dispose()
      
      return {
        frequency,
        confidence: maxConfidence,
        note,
        cents,
        timestamp: Date.now()
      }
    } catch (error) {
      console.error('CREPE pitch detection error:', error)
      return null
    }
  }

  private resample(audioData: Float32Array, fromSampleRate: number, toSampleRate: number): Float32Array {
    const ratio = fromSampleRate / toSampleRate
    const newLength = Math.round(audioData.length / ratio)
    const result = new Float32Array(newLength)
    
    for (let i = 0; i < newLength; i++) {
      const sourceIndex = i * ratio
      const index = Math.floor(sourceIndex)
      const fraction = sourceIndex - index
      
      if (index + 1 < audioData.length) {
        result[i] = audioData[index] * (1 - fraction) + audioData[index + 1] * fraction
      } else {
        result[i] = audioData[index]
      }
    }
    
    return result
  }

  private binToFrequency(bin: number): number {
    // CREPE outputs 360 bins covering 0-2000 Hz
    return (bin / 360) * 2000
  }

  private frequencyToNote(frequency: number): { note: string, cents: number } {
    if (frequency <= 0) return { note: '', cents: 0 }
    
    // Calculate note using A4 = 440Hz as reference
    const A4 = 440
    const C0 = A4 * Math.pow(2, -4.75) // C0 frequency
    
    const noteNumber = 12 * Math.log2(frequency / C0)
    const noteIndex = Math.round(noteNumber) % 12
    const octave = Math.floor(noteNumber / 12)
    
    const noteName = NOTE_NAMES[noteIndex] + octave
    
    // Calculate cents deviation from exact note
    const exactNoteFreq = C0 * Math.pow(2, Math.round(noteNumber) / 12)
    const cents = Math.round(1200 * Math.log2(frequency / exactNoteFreq))
    
    return { note: noteName, cents }
  }

  async cleanup(): Promise<void> {
    this.stopAnalysis()
    
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => track.stop())
      this.mediaStream = null
    }
    
    if (this.audioContext) {
      await this.audioContext.close()
      this.audioContext = null
    }
    
    if (this.crepeModel) {
      this.crepeModel.dispose()
      this.crepeModel = null
    }
    
    this.isInitialized = false
    console.log('Audio analysis service cleaned up')
  }

  getAnalysisState(): { isInitialized: boolean, isAnalyzing: boolean } {
    return {
      isInitialized: this.isInitialized,
      isAnalyzing: this.isAnalyzing
    }
  }
}