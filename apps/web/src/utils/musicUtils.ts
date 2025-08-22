// Music theory utilities for the guitar tuner

export interface GuitarString {
  name: string
  number: number
  frequency: number
  note: string
  octave: number
}

export interface TuningResult {
  detectedFrequency: number
  targetString: GuitarString
  cents: number
  isInTune: boolean
  isSharp: boolean
  isFlat: boolean
}

// Standard tuning frequencies (Hz) for EADGBE
export const GUITAR_STRINGS: GuitarString[] = [
  { name: '6th String', number: 6, frequency: 82.407, note: 'E', octave: 2 },
  { name: '5th String', number: 5, frequency: 110.000, note: 'A', octave: 2 },
  { name: '4th String', number: 4, frequency: 146.832, note: 'D', octave: 3 },
  { name: '3rd String', number: 3, frequency: 196.000, note: 'G', octave: 3 },
  { name: '2nd String', number: 2, frequency: 246.942, note: 'B', octave: 3 },
  { name: '1st String', number: 1, frequency: 329.628, note: 'E', octave: 4 },
]

// Note names for reference
export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

// Tuning thresholds
export const TUNING_THRESHOLD = 5 // ±5 cents for in-tune
export const DISPLAY_THRESHOLD = 50 // ±50 cents for display range

/**
 * Convert frequency to the nearest note
 */
export function frequencyToNote(frequency: number): { note: string; octave: number; cents: number } {
  // A4 = 440 Hz is our reference
  const A4 = 440
  const A4_MIDI = 69
  
  // Calculate MIDI note number
  const midiNote = 12 * Math.log2(frequency / A4) + A4_MIDI
  const roundedMidi = Math.round(midiNote)
  
  // Calculate cents deviation
  const cents = Math.round((midiNote - roundedMidi) * 100)
  
  // Convert MIDI to note name and octave
  const noteIndex = roundedMidi % 12
  const octave = Math.floor(roundedMidi / 12) - 1
  const note = NOTE_NAMES[noteIndex]
  
  return { note, octave, cents }
}

/**
 * Calculate cents difference between two frequencies
 */
export function centsDiff(frequency1: number, frequency2: number): number {
  if (frequency1 <= 0 || frequency2 <= 0) {
    return 0
  }
  return Math.round(1200 * Math.log2(frequency1 / frequency2))
}

/**
 * Find the closest guitar string for a given frequency
 */
export function findClosestString(frequency: number): GuitarString {
  let closestString = GUITAR_STRINGS[0]
  let minDifference = Math.abs(frequency - closestString.frequency)
  
  for (const string of GUITAR_STRINGS) {
    const difference = Math.abs(frequency - string.frequency)
    if (difference < minDifference) {
      minDifference = difference
      closestString = string
    }
  }
  
  return closestString
}

/**
 * Analyze a detected frequency and return tuning information
 */
export function analyzeTuning(detectedFrequency: number): TuningResult {
  const targetString = findClosestString(detectedFrequency)
  const cents = centsDiff(detectedFrequency, targetString.frequency)
  
  const isInTune = Math.abs(cents) <= TUNING_THRESHOLD
  const isSharp = cents > TUNING_THRESHOLD
  const isFlat = cents < -TUNING_THRESHOLD
  
  return {
    detectedFrequency,
    targetString,
    cents,
    isInTune,
    isSharp,
    isFlat,
  }
}

/**
 * Format frequency for display
 */
export function formatFrequency(frequency: number): string {
  return frequency.toFixed(1) + ' Hz'
}

/**
 * Format cents for display
 */
export function formatCents(cents: number): string {
  const sign = cents > 0 ? '+' : ''
  return `${sign}${cents}¢`
}

/**
 * Get tuning status text
 */
export function getTuningStatus(result: TuningResult): string {
  if (result.isInTune) {
    return 'In Tune'
  } else if (result.isSharp) {
    return 'Sharp'
  } else if (result.isFlat) {
    return 'Flat'
  } else {
    return 'Tuning...'
  }
}

/**
 * Get color for tuning status
 */
export function getTuningColor(result: TuningResult): string {
  if (result.isInTune) {
    return 'green'
  } else if (Math.abs(result.cents) > 30) {
    return 'red'
  } else {
    return 'yellow'
  }
}

/**
 * Calculate needle position for gauge (-1 to 1)
 */
export function getNeedlePosition(cents: number): number {
  // Clamp to display range
  const clampedCents = Math.max(-DISPLAY_THRESHOLD, Math.min(DISPLAY_THRESHOLD, cents))
  return clampedCents / DISPLAY_THRESHOLD
}

/**
 * Generate synthetic test frequencies for demo mode
 */
export function generateTestFrequencies(): number[] {
  const testFrequencies: number[] = []
  
  for (const string of GUITAR_STRINGS) {
    // Add perfectly tuned frequency
    testFrequencies.push(string.frequency)
    
    // Add slightly sharp frequency
    testFrequencies.push(string.frequency * Math.pow(2, 10/1200)) // +10 cents
    
    // Add slightly flat frequency
    testFrequencies.push(string.frequency * Math.pow(2, -10/1200)) // -10 cents
  }
  
  return testFrequencies
}

/**
 * Validate if a frequency is in the guitar range
 */
export function isValidGuitarFrequency(frequency: number): boolean {
  const minFreq = GUITAR_STRINGS[0].frequency * 0.5 // Half of lowest string
  const maxFreq = GUITAR_STRINGS[GUITAR_STRINGS.length - 1].frequency * 2 // Double of highest string
  return frequency >= minFreq && frequency <= maxFreq
}