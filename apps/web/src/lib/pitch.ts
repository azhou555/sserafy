/**
 * Guitar string reference frequencies (standard EADGBE tuning)
 */
export const GUITAR_STRINGS = [
  { name: 'E2', freq: 82.41, string: 6 },
  { name: 'A2', freq: 110.0, string: 5 },
  { name: 'D3', freq: 146.83, string: 4 },
  { name: 'G3', freq: 196.0, string: 3 },
  { name: 'B3', freq: 246.94, string: 2 },
  { name: 'E4', freq: 329.63, string: 1 },
] as const

export type GuitarString = (typeof GUITAR_STRINGS)[number]

/** Compute cents deviation: positive = sharp, negative = flat */
export function centsDiff(detected: number, target: number): number {
  return 1200 * Math.log2(detected / target)
}

/** Find the closest guitar string to a given frequency */
export function closestString(hz: number): { string: GuitarString; cents: number } | null {
  if (hz <= 0) return null

  let best: GuitarString | null = null
  let bestCents = Infinity

  for (const s of GUITAR_STRINGS) {
    const c = centsDiff(hz, s.freq)
    if (Math.abs(c) < Math.abs(bestCents)) {
      bestCents = c
      best = s
    }
  }

  if (!best) return null
  return { string: best, cents: bestCents }
}

/**
 * Autocorrelation-based pitch detection (YIN-inspired).
 * Returns detected frequency in Hz, or -1 if not detected.
 */
export function detectPitch(buffer: Float32Array, sampleRate: number): number {
  const SIZE = buffer.length
  const MAX_SAMPLES = Math.floor(SIZE / 2)
  const MIN_FREQ = 70 // below E2
  const MAX_FREQ = 400 // above E4

  const minPeriod = Math.floor(sampleRate / MAX_FREQ)
  const maxPeriod = Math.ceil(sampleRate / MIN_FREQ)

  // RMS check — ignore silence
  let rms = 0
  for (let i = 0; i < SIZE; i++) rms += buffer[i] * buffer[i]
  rms = Math.sqrt(rms / SIZE)
  if (rms < 0.01) return -1

  // Autocorrelation
  const correlations = new Float32Array(MAX_SAMPLES)
  for (let lag = 0; lag < MAX_SAMPLES; lag++) {
    let sum = 0
    for (let i = 0; i < MAX_SAMPLES; i++) {
      sum += buffer[i] * buffer[i + lag]
    }
    correlations[lag] = sum
  }

  // Find best peak in the guitar frequency range
  let bestLag = -1
  let bestCorr = -Infinity

  for (let lag = minPeriod; lag <= Math.min(maxPeriod, MAX_SAMPLES - 1); lag++) {
    const c = correlations[lag]
    if (c > bestCorr) {
      bestCorr = c
      bestLag = lag
    }
  }

  // Reject if correlation is too weak relative to zero-lag
  if (bestCorr < correlations[0] * 0.3) return -1
  if (bestLag <= 0) return -1

  // Parabolic interpolation for sub-sample accuracy
  const prev = correlations[bestLag - 1] ?? 0
  const next = correlations[bestLag + 1] ?? 0
  const denom = 2 * (2 * bestCorr - prev - next)
  const refinedLag = denom !== 0 ? bestLag - (next - prev) / denom : bestLag

  return sampleRate / refinedLag
}
