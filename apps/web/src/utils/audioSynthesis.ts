// Audio synthesis utilities for demo mode

export class AudioSynthesizer {
  private audioContext: AudioContext | null = null
  private gainNode: GainNode | null = null
  private oscillator: OscillatorNode | null = null
  private activeOscillators: OscillatorNode[] = []
  private isPlaying = false

  constructor() {
    this.initializeAudioContext()
  }

  private initializeAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      if (!AudioContextClass) {
        console.warn('Web Audio API not supported')
        return
      }

      this.audioContext = new AudioContextClass()
      this.gainNode = this.audioContext.createGain()
      this.gainNode.connect(this.audioContext.destination)
      
      // Set initial volume (quiet)
      this.gainNode.gain.value = 0.1

      console.log('🎵 Audio synthesizer initialized')
    } catch (error) {
      console.error('Failed to initialize audio synthesizer:', error)
    }
  }

  async playGuitarString(stringNumber: number, duration: number = 2000) {
    // Standard tuning frequencies (Hz) for EADGBE
    const stringFrequencies: { [key: number]: number } = {
      1: 329.628, // High E
      2: 246.942, // B
      3: 196.000, // G
      4: 146.832, // D
      5: 110.000, // A
      6: 82.407,  // Low E
    }

    const frequency = stringFrequencies[stringNumber]
    if (frequency) {
      await this.playFrequency(frequency, duration)
    }
  }

  async playFrequency(frequency: number, duration: number = 2000) {
    if (!this.audioContext || !this.gainNode) {
      console.warn('Audio synthesizer not available')
      return
    }

    try {
      // Resume context if suspended
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume()
      }

      // Stop any currently playing note
      this.stopNote()

      const now = this.audioContext.currentTime
      const durationSec = duration / 1000

      // Create a realistic acoustic guitar sound using multiple oscillators
      const masterGain = this.audioContext.createGain()
      masterGain.connect(this.gainNode)

      // Add very subtle vibrato for realism
      const vibratoLFO = this.audioContext.createOscillator()
      vibratoLFO.type = 'sine'
      vibratoLFO.frequency.setValueAtTime(4.5, now) // 4.5 Hz vibrato
      
      const vibratoGain = this.audioContext.createGain()
      vibratoGain.gain.setValueAtTime(frequency * 0.003, now) // Very subtle, 0.3% frequency modulation
      vibratoLFO.connect(vibratoGain)

      // Main oscillator (fundamental frequency) - triangle wave for warmth
      const mainOsc = this.audioContext.createOscillator()
      mainOsc.type = 'triangle'
      mainOsc.frequency.setValueAtTime(frequency, now)
      vibratoGain.connect(mainOsc.frequency) // Connect vibrato
      
      const mainGain = this.audioContext.createGain()
      mainGain.gain.setValueAtTime(0.4, now)
      mainOsc.connect(mainGain)
      mainGain.connect(masterGain)

      // Second harmonic (octave) - adds body
      const harmonic2 = this.audioContext.createOscillator()
      harmonic2.type = 'sine'
      harmonic2.frequency.setValueAtTime(frequency * 2, now)
      
      const harmonic2Gain = this.audioContext.createGain()
      harmonic2Gain.gain.setValueAtTime(0.15, now)
      harmonic2.connect(harmonic2Gain)
      harmonic2Gain.connect(masterGain)

      // Third harmonic - adds brightness
      const harmonic3 = this.audioContext.createOscillator()
      harmonic3.type = 'sine'
      harmonic3.frequency.setValueAtTime(frequency * 3, now)
      
      const harmonic3Gain = this.audioContext.createGain()
      harmonic3Gain.gain.setValueAtTime(0.08, now)
      harmonic3.connect(harmonic3Gain)
      harmonic3Gain.connect(masterGain)

      // Fifth harmonic - adds character
      const harmonic5 = this.audioContext.createOscillator()
      harmonic5.type = 'sine'
      harmonic5.frequency.setValueAtTime(frequency * 5, now)
      
      const harmonic5Gain = this.audioContext.createGain()
      harmonic5Gain.gain.setValueAtTime(0.04, now)
      harmonic5.connect(harmonic5Gain)
      harmonic5Gain.connect(masterGain)

      // Body resonance filter (simulates guitar body) - varies by frequency
      const bodyFilter = this.audioContext.createBiquadFilter()
      bodyFilter.type = 'peaking'
      // Adjust body resonance frequency based on the note being played
      const bodyResonance = frequency < 110 ? 80 : frequency < 200 ? 120 : 150
      const bodyGain = frequency < 110 ? 4 : frequency < 200 ? 3 : 2 // More resonance for lower notes
      bodyFilter.frequency.setValueAtTime(bodyResonance, now)
      bodyFilter.Q.setValueAtTime(2.5, now)
      bodyFilter.gain.setValueAtTime(bodyGain, now)

      // String brightness filter
      const brightnessFilter = this.audioContext.createBiquadFilter()
      brightnessFilter.type = 'lowpass'
      brightnessFilter.frequency.setValueAtTime(frequency * 8, now)
      brightnessFilter.Q.setValueAtTime(0.8, now)

      // Connect filters
      masterGain.connect(bodyFilter)
      bodyFilter.connect(brightnessFilter)
      brightnessFilter.connect(this.audioContext.destination)

      // Realistic guitar envelope - sharp attack, slower decay
      masterGain.gain.cancelScheduledValues(now)
      masterGain.gain.setValueAtTime(0, now)
      masterGain.gain.exponentialRampToValueAtTime(0.8, now + 0.002) // Very fast attack (2ms)
      masterGain.gain.exponentialRampToValueAtTime(0.6, now + 0.1)   // Quick initial decay
      masterGain.gain.exponentialRampToValueAtTime(0.3, now + 0.5)   // Slower sustain decay
      masterGain.gain.exponentialRampToValueAtTime(0.1, now + durationSec - 0.2) // Long sustain
      masterGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec) // Fade out

      // Start all oscillators including vibrato
      const oscillators = [mainOsc, harmonic2, harmonic3, harmonic5, vibratoLFO]
      this.activeOscillators = oscillators
      oscillators.forEach(osc => {
        osc.start(now)
        osc.stop(now + durationSec)
      })

      this.isPlaying = true
      this.oscillator = mainOsc // Keep reference to main oscillator for cleanup

      // Clean up when note ends
      mainOsc.onended = () => {
        this.isPlaying = false
        this.oscillator = null
        this.activeOscillators = []
        // Clean up nodes
        try {
          masterGain.disconnect()
          bodyFilter.disconnect()
          brightnessFilter.disconnect()
        } catch (e) {
          // Nodes may already be cleaned up
        }
      }

      console.log(`🎸 Playing realistic guitar tone at ${frequency.toFixed(1)} Hz for ${duration}ms`)
    } catch (error) {
      console.error('Failed to play frequency:', error)
    }
  }

  stopNote() {
    if (this.isPlaying) {
      try {
        // Stop all active oscillators
        this.activeOscillators.forEach(osc => {
          try {
            osc.stop()
          } catch (e) {
            // Oscillator might already be stopped
          }
        })
        
        // Fallback: stop main oscillator if it exists
        if (this.oscillator) {
          try {
            this.oscillator.stop()
          } catch (e) {
            // Oscillator might already be stopped
          }
        }
        
        this.oscillator = null
        this.activeOscillators = []
        this.isPlaying = false
        console.log('🔇 Stopped all guitar oscillators')
      } catch (error) {
        console.error('Error stopping note:', error)
      }
    }
  }

  setVolume(volume: number) {
    if (this.gainNode) {
      // Clamp volume between 0 and 1
      const clampedVolume = Math.max(0, Math.min(1, volume))
      this.gainNode.gain.value = clampedVolume * 0.1 // Keep it quiet
      console.log(`🔊 Volume set to ${(clampedVolume * 100).toFixed(0)}%`)
    }
  }

  dispose() {
    this.stopNote()
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
      this.gainNode = null
    }
  }

  get isSupported(): boolean {
    return this.audioContext !== null
  }

  get currentlyPlaying(): boolean {
    return this.isPlaying
  }

  async resumeContext(): Promise<void> {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
      console.log('🎵 Audio context resumed')
    }
  }
}

// Singleton instance
let synthesizer: AudioSynthesizer | null = null

export function getAudioSynthesizer(): AudioSynthesizer {
  if (!synthesizer) {
    synthesizer = new AudioSynthesizer()
  }
  return synthesizer
}

export function disposeAudioSynthesizer() {
  if (synthesizer) {
    synthesizer.dispose()
    synthesizer = null
  }
}