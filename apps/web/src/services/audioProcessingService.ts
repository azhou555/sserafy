import * as Tone from 'tone';

export interface PitchDetectionResult {
  frequency: number;
  confidence: number;
  note: string;
  timestamp: number;
}

export interface ChordDetectionResult {
  chord: string;
  confidence: number;
  timestamp: number;
  notes: string[];
}

export interface TimingAnalysis {
  timestamp: number;
  expectedTime: number;
  offset: number; // milliseconds early/late
  category: 'early' | 'late' | 'on-time';
}

export interface MistakeEvent {
  timestamp: number;
  type: 'pitch' | 'timing' | 'missed';
  expected?: string;
  actual?: string;
  measure?: number;
  beat?: number;
  confidence?: number;
}

export class AudioProcessingService {
  private audioContext: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private microphone: MediaStreamAudioSourceNode | null = null;
  private isListening = false;
  private pitchDetectionWorker: Worker | null = null;
  
  private readonly SAMPLE_RATE = 44100;
  private readonly BUFFER_SIZE = 4096;

  async initialize(): Promise<void> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Audio input not supported in this browser');
    }

    await Tone.start();
    this.audioContext = Tone.context.rawContext as AudioContext;
    
    // Initialize pitch detection worker
    this.initializePitchDetectionWorker();
  }

  private initializePitchDetectionWorker(): void {
    const workerCode = `
      // CREPE-style pitch detection using autocorrelation
      function autocorrelate(buffer, sampleRate) {
        const minFreq = 82; // E2
        const maxFreq = 1319; // E6
        const minPeriod = Math.floor(sampleRate / maxFreq);
        const maxPeriod = Math.floor(sampleRate / minFreq);
        
        const correlations = new Float32Array(maxPeriod - minPeriod + 1);
        
        for (let period = minPeriod; period <= maxPeriod; period++) {
          let sum = 0;
          let count = 0;
          
          for (let i = 0; i < buffer.length - period; i++) {
            sum += buffer[i] * buffer[i + period];
            count++;
          }
          
          correlations[period - minPeriod] = count > 0 ? sum / count : 0;
        }
        
        let maxCorrelation = 0;
        let bestPeriod = 0;
        
        for (let i = 0; i < correlations.length; i++) {
          if (correlations[i] > maxCorrelation) {
            maxCorrelation = correlations[i];
            bestPeriod = i + minPeriod;
          }
        }
        
        const frequency = bestPeriod > 0 ? sampleRate / bestPeriod : 0;
        return { frequency, confidence: maxCorrelation };
      }
      
      function frequencyToNote(frequency) {
        const A4 = 440;
        const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
        
        if (frequency <= 0) return { note: '', octave: 0 };
        
        const semitones = Math.round(12 * Math.log2(frequency / A4));
        const noteIndex = (semitones + 9 + 1200) % 12; // +9 to start from C, +1200 for safety
        const octave = Math.floor((semitones + 9) / 12) + 4;
        
        return { note: noteNames[noteIndex], octave };
      }
      
      self.onmessage = function(e) {
        const { buffer, sampleRate } = e.data;
        const result = autocorrelate(buffer, sampleRate);
        const { note, octave } = frequencyToNote(result.frequency);
        
        self.postMessage({
          frequency: result.frequency,
          confidence: result.confidence,
          note: note + octave,
          timestamp: Date.now()
        });
      };
    `;

    const blob = new Blob([workerCode], { type: 'application/javascript' });
    this.pitchDetectionWorker = new Worker(URL.createObjectURL(blob));
  }

  async startListening(): Promise<MediaStream> {
    if (this.isListening) {
      throw new Error('Already listening');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        sampleRate: this.SAMPLE_RATE,
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    if (!this.audioContext) {
      throw new Error('Audio context not initialized');
    }

    this.microphone = this.audioContext.createMediaStreamSource(stream);
    this.analyser = this.audioContext.createAnalyser();
    this.analyser.fftSize = this.BUFFER_SIZE;
    this.analyser.smoothingTimeConstant = 0;
    
    this.microphone.connect(this.analyser);
    this.isListening = true;

    return stream;
  }

  stopListening(): void {
    if (this.microphone) {
      this.microphone.disconnect();
      this.microphone = null;
    }
    
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    
    this.isListening = false;
  }

  async detectPitch(): Promise<PitchDetectionResult | null> {
    if (!this.analyser || !this.pitchDetectionWorker) {
      return null;
    }

    const bufferLength = this.analyser.fftSize;
    const buffer = new Float32Array(bufferLength);
    this.analyser.getFloatTimeDomainData(buffer);

    // Check if there's enough signal
    const rms = Math.sqrt(buffer.reduce((sum, value) => sum + value * value, 0) / buffer.length);
    if (rms < 0.01) { // Silence threshold
      return null;
    }

    return new Promise((resolve) => {
      const handleMessage = (e: MessageEvent) => {
        this.pitchDetectionWorker!.removeEventListener('message', handleMessage);
        resolve(e.data);
      };
      
      this.pitchDetectionWorker!.addEventListener('message', handleMessage);
      this.pitchDetectionWorker!.postMessage({
        buffer,
        sampleRate: this.SAMPLE_RATE
      });
    });
  }

  // Simple chord detection based on multiple simultaneous notes
  async detectChord(pitchHistory: PitchDetectionResult[], windowMs = 500): Promise<ChordDetectionResult | null> {
    const now = Date.now();
    const recentPitches = pitchHistory.filter(p => now - p.timestamp <= windowMs && p.confidence > 0.3);
    
    if (recentPitches.length < 2) {
      return null;
    }

    // Group by note names (ignoring octave for chord detection)
    const noteGroups = new Map<string, PitchDetectionResult[]>();
    recentPitches.forEach(pitch => {
      const noteWithoutOctave = pitch.note.replace(/\d+$/, '');
      if (!noteGroups.has(noteWithoutOctave)) {
        noteGroups.set(noteWithoutOctave, []);
      }
      noteGroups.get(noteWithoutOctave)!.push(pitch);
    });

    const uniqueNotes = Array.from(noteGroups.keys());
    if (uniqueNotes.length < 3) {
      return null;
    }

    // Simple chord recognition (can be expanded)
    const chord = this.recognizeChord(uniqueNotes);
    const avgConfidence = recentPitches.reduce((sum, p) => sum + p.confidence, 0) / recentPitches.length;

    return {
      chord,
      confidence: avgConfidence,
      timestamp: now,
      notes: uniqueNotes
    };
  }

  private recognizeChord(notes: string[]): string {
    const sortedNotes = [...notes].sort();
    const noteStr = sortedNotes.join(',');
    
    // Basic chord patterns (can be expanded significantly)
    const chordPatterns: Record<string, string> = {
      'C,E,G': 'C',
      'D,F#,A': 'D',
      'E,G#,B': 'E',
      'F,A,C': 'F',
      'G,B,D': 'G',
      'A,C#,E': 'A',
      'B,D#,F#': 'B',
      // Minor chords
      'C,D#,G': 'Cm',
      'D,F,A': 'Dm',
      'E,G,B': 'Em',
      'F,G#,C': 'Fm',
      'G,A#,D': 'Gm',
      'A,C,E': 'Am',
      'B,D,F#': 'Bm',
    };

    return chordPatterns[noteStr] || `${sortedNotes[0]} (${sortedNotes.length} notes)`;
  }

  analyzeTimingAccuracy(
    actualTimestamp: number,
    expectedTimestamp: number,
    toleranceMs = 50
  ): TimingAnalysis {
    const offset = actualTimestamp - expectedTimestamp;
    let category: 'early' | 'late' | 'on-time';
    
    if (Math.abs(offset) <= toleranceMs) {
      category = 'on-time';
    } else if (offset < 0) {
      category = 'early';
    } else {
      category = 'late';
    }

    return {
      timestamp: actualTimestamp,
      expectedTime: expectedTimestamp,
      offset,
      category
    };
  }

  // Calculate accuracy percentage based on correct vs total notes
  calculateAccuracy(correctNotes: number, totalNotes: number): number {
    if (totalNotes === 0) return 0;
    return Math.round((correctNotes / totalNotes) * 100) / 100; // Two decimal places
  }

  // Determine overall timing category from multiple timing analyses
  categorizeOverallTiming(timingAnalyses: TimingAnalysis[]): string {
    if (timingAnalyses.length === 0) return 'unknown';
    
    const categories = timingAnalyses.map(t => t.category);
    const onTime = categories.filter(c => c === 'on-time').length;
    const early = categories.filter(c => c === 'early').length;
    const late = categories.filter(c => c === 'late').length;
    
    const total = categories.length;
    const onTimePercentage = onTime / total;
    
    if (onTimePercentage >= 0.7) return 'on-time';
    if (early > late * 1.5) return 'ahead';
    if (late > early * 1.5) return 'behind';
    return 'mixed';
  }

  cleanup(): void {
    this.stopListening();
    
    if (this.pitchDetectionWorker) {
      this.pitchDetectionWorker.terminate();
      this.pitchDetectionWorker = null;
    }
    
    this.audioContext = null;
  }
}

export const audioProcessingService = new AudioProcessingService();