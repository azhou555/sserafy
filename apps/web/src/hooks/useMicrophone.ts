import { useState, useEffect, useCallback } from 'react'
import { AudioProcessor } from '../utils/audioUtils'

export type MicrophoneState = 
  | 'idle'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'unavailable'
  | 'error'

export interface MicrophoneError {
  type: 'permission' | 'device' | 'initialization' | 'unknown'
  message: string
  details?: string
}

export interface UseMicrophoneReturn {
  state: MicrophoneState
  error: MicrophoneError | null
  audioProcessor: AudioProcessor | null
  requestPermission: () => Promise<AudioProcessor | void>
  stopMicrophone: () => void
  resetMicrophone: () => void
  isActive: boolean
}

export function useMicrophone(): UseMicrophoneReturn {
  const [state, setState] = useState<MicrophoneState>('idle')
  
  // Add logging to setState
  const setStateWithLogging = useCallback((newState: MicrophoneState) => {
    setState(currentState => {
      console.log('🔄 Microphone state changing:', {
        from: currentState,
        to: newState,
        stack: new Error().stack?.split('\n')[3]?.trim()
      })
      return newState
    })
    
    // Add a timeout to verify the state actually changed
    setTimeout(() => {
      setState(currentState => {
        console.log('🔍 State verification after change:', {
          expected: newState,
          actual: currentState
        })
        return currentState
      })
    }, 100)
  }, [])
  const [error, setError] = useState<MicrophoneError | null>(null)
  const [audioProcessor, setAudioProcessor] = useState<AudioProcessor | null>(null)

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const handleError = useCallback((err: any, type: MicrophoneError['type'] = 'unknown') => {
    console.error('Microphone error:', err)
    
    let message: string
    let details: string | undefined

    switch (type) {
      case 'permission':
        message = 'Microphone access denied'
        details = 'Please allow microphone access in your browser settings to use the tuner'
        break
      case 'device':
        message = 'No microphone device found'
        details = 'Please connect a microphone and try again'
        break
      case 'initialization':
        message = 'Failed to initialize audio system'
        details = 'There was a problem setting up the audio processing'
        break
      default:
        message = 'An unknown error occurred'
        details = err instanceof Error ? err.message : String(err)
    }

    setError({ type, message, details })
    setStateWithLogging('error')
  }, [setStateWithLogging])

  const requestPermission = useCallback(async () => {
    console.log('🎤 requestPermission called with current state:', state)
    
    if (state === 'granted' && audioProcessor) {
      console.log('⚠️ Already granted with processor, skipping')
      return
    }
    
    if (state === 'requesting') {
      console.log('⚠️ Already requesting, but forcing restart...')
      // Reset state to allow retry
      setStateWithLogging('idle')
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    console.log('📝 Setting state to requesting...')
    setStateWithLogging('requesting')
    clearError()

    try {
      // Check if we're on HTTPS or localhost  
      const isLocalhost = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
      const isSecureContext = window.isSecureContext || location.protocol === 'https:' || isLocalhost
      
      console.log('🔒 Security context check:', {
        isSecureContext,
        protocol: location.protocol,
        hostname: location.hostname,
        isLocalhost,
        windowIsSecureContext: window.isSecureContext
      })
      
      // Allow HTTP on localhost for development, but warn about it
      if (!isSecureContext && !isLocalhost) {
        throw new Error('Microphone access requires HTTPS or localhost')
      }
      
      if (isLocalhost && location.protocol === 'http:') {
        console.warn('⚠️ Running on HTTP localhost - microphone access may be limited in some browsers')
      }

      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        handleError(new Error('getUserMedia is not supported in this browser'), 'device')
        return
      }
      
      console.log('✅ getUserMedia is supported')

      // Check if microphone devices are available
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioInputs = devices.filter(device => device.kind === 'audioinput')
        
        if (audioInputs.length === 0) {
          handleError(new Error('No audio input devices found'), 'device')
          return
        }
      } catch (deviceError) {
        console.warn('Could not enumerate devices, proceeding anyway:', deviceError)
      }

      // Initialize audio processor
      console.log('🔧 Creating AudioProcessor...')
      let processor: AudioProcessor | null = null
      
      try {
        processor = new AudioProcessor()
        console.log('✅ AudioProcessor instance created')
        
        console.log('🔧 Starting AudioProcessor initialization...')
        console.log('⏳ This will request microphone permission...')
        await processor.initialize()
        console.log('✅ AudioProcessor initialized successfully')
        
        // Verify the processor is properly initialized
        const isInitialized = processor.isInitialized()
        console.log('🔍 Post-initialization check:', {
          processorExists: !!processor,
          isInitializedMethod: typeof processor.isInitialized,
          isInitializedResult: isInitialized
        })
        
        if (!isInitialized) {
          throw new Error('AudioProcessor initialization completed but isInitialized() returned false')
        }
        
        console.log('📝 Setting audioProcessor state...')
        setAudioProcessor(processor)
        
        // Wait a brief moment to ensure state update has processed
        await new Promise(resolve => setTimeout(resolve, 50))
        
        console.log('📝 Setting microphone state to granted...')
        setStateWithLogging('granted')
        
        console.log('✅ Microphone setup complete:', {
          processorSet: !!processor,
          processorInitialized: processor.isInitialized(),
          state: 'granted'
        })
        
        // Return the processor directly so callers can use it immediately
        return processor
      } catch (initError: any) {
        console.error('❌ AudioProcessor initialization failed:', initError)
        console.log('🔍 Error details:', {
          name: initError.name,
          message: initError.message,
          stack: initError.stack
        })
        processor?.dispose()
        console.error('AudioProcessor initialization failed:', initError)
        
        // Check specific error types
        if (initError.name === 'NotAllowedError' || initError.name === 'PermissionDeniedError') {
          handleError(initError, 'permission')
        } else if (initError.name === 'NotFoundError' || initError.name === 'DevicesNotFoundError') {
          handleError(initError, 'device')
        } else if (initError.message?.includes('timeout')) {
          // Handle timeout errors specifically
          handleError(new Error('Microphone permission request timed out. Please check browser settings.'), 'permission')
        } else {
          // Provide more helpful error message
          const enhancedError = new Error(`Audio initialization failed: ${initError.message}`)
          handleError(enhancedError, 'initialization')
        }
      }
    } catch (err: any) {
      console.error('Microphone permission request failed:', err)
      if (err.name === 'NotAllowedError') {
        handleError(err, 'permission')
      } else if (err.name === 'NotFoundError') {
        handleError(err, 'device')
      } else {
        handleError(err, 'unknown')
      }
    }
  }, [state, clearError, handleError, setStateWithLogging])

  const stopMicrophone = useCallback(() => {
    console.log('🛑 stopMicrophone called, stack trace:', new Error().stack)
    if (audioProcessor) {
      audioProcessor.dispose()
      setAudioProcessor(null)
    }
    setStateWithLogging('idle')
    clearError()
  }, [audioProcessor, clearError, setStateWithLogging])

  const resetMicrophone = useCallback(() => {
    console.log('🔄 Resetting microphone state')
    stopMicrophone()
    setTimeout(() => {
      setStateWithLogging('idle')
      clearError()
    }, 100)
  }, [stopMicrophone, setStateWithLogging, clearError])

  // Check initial microphone permission status
  useEffect(() => {
    const checkPermissionStatus = async () => {
      try {
        if (navigator.permissions && navigator.permissions.query) {
          const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName })
          
          console.log('🔍 Initial permission check:', {
            permissionState: permission.state,
            currentState: state
          })
          
          if (permission.state === 'denied') {
            setStateWithLogging('denied')
          } else if (permission.state === 'granted' && state === 'idle') {
            // Only set to idle if we're currently idle, don't override other states
            console.log('📝 Permission already granted, keeping current state')
          }
          // Listen for permission changes
          permission.addEventListener('change', () => {
            console.log('🔔 Permission state changed:', permission.state)
            if (permission.state === 'denied') {
              setStateWithLogging('denied')
              stopMicrophone()
            }
          })
        }
      } catch (err) {
        // Permission API not supported, continue normally
        console.log('Permission API not supported')
      }
    }

    checkPermissionStatus()
  }, [stopMicrophone])

  // Check if getUserMedia is available
  useEffect(() => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStateWithLogging('unavailable')
      setError({
        type: 'device',
        message: 'Microphone not supported',
        details: 'Your browser does not support microphone access'
      })
    }
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (audioProcessor) {
        audioProcessor.dispose()
      }
    }
  }, [audioProcessor])

  const isActive = state === 'granted' && audioProcessor !== null

  return {
    state,
    error,
    audioProcessor,
    requestPermission,
    stopMicrophone,
    resetMicrophone,
    isActive,
  }
}