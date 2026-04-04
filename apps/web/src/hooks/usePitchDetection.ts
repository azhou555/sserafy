import { useState, useEffect, useRef, useCallback } from 'react'
import { detectPitch, closestString, type GuitarString } from '../lib/pitch'

export type TunerStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'error'

export interface PitchReading {
  hz: number
  string: GuitarString
  cents: number
  inTune: boolean
}

export function usePitchDetection() {
  const [status, setStatus] = useState<TunerStatus>('idle')
  const [reading, setReading] = useState<PitchReading | null>(null)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const rafRef = useRef<number | null>(null)
  const bufferRef = useRef<Float32Array | null>(null)

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current)
    streamRef.current?.getTracks().forEach((t) => t.stop())
    audioCtxRef.current?.close()
    audioCtxRef.current = null
    analyserRef.current = null
    streamRef.current = null
    rafRef.current = null
    setStatus('idle')
    setReading(null)
  }, [])

  const start = useCallback(async () => {
    setStatus('requesting')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false })
      streamRef.current = stream

      const ctx = new AudioContext()
      audioCtxRef.current = ctx

      const analyser = ctx.createAnalyser()
      analyser.fftSize = 4096
      analyser.smoothingTimeConstant = 0.0
      analyserRef.current = analyser

      const source = ctx.createMediaStreamSource(stream)
      source.connect(analyser)

      bufferRef.current = new Float32Array(analyser.fftSize)
      setStatus('active')

      const loop = () => {
        if (!analyserRef.current || !bufferRef.current) return
        analyserRef.current.getFloatTimeDomainData(bufferRef.current)
        const hz = detectPitch(bufferRef.current, ctx.sampleRate)
        const match = hz > 0 ? closestString(hz) : null

        if (match) {
          setReading({
            hz,
            string: match.string,
            cents: match.cents,
            inTune: Math.abs(match.cents) <= 5,
          })
        } else {
          setReading(null)
        }

        rafRef.current = requestAnimationFrame(loop)
      }

      rafRef.current = requestAnimationFrame(loop)
    } catch (err) {
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError')
      setStatus(isDenied ? 'denied' : 'error')
    }
  }, [])

  useEffect(() => () => stop(), [stop])

  return { status, reading, start, stop }
}
