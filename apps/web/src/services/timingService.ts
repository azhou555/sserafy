import * as Tone from 'tone';
import { PitchDetectionResult, TimingAnalysis, MistakeEvent } from './audioProcessingService';

export interface TabNote {
  fret: number;
  string: number;
  expectedNote: string;
  startTime: number; // In beats relative to start
  duration: number; // In beats
  measure: number;
  beat: number;
}

export interface TabMeasure {
  number: number;
  timeSignature: [number, number]; // [numerator, denominator]
  notes: TabNote[];
}

export interface PlaybackConfig {
  bpm: number;
  timeSignature: [number, number];
  startTime: number;
  metronomeEnabled: boolean;
}

export interface PerformanceSession {
  config: PlaybackConfig;
  tabData: TabMeasure[];
  startTimestamp: number;
  endTimestamp?: number;
  pitchHistory: PitchDetectionResult[];
  timingAnalyses: TimingAnalysis[];
  mistakes: MistakeEvent[];
}

export class TimingService {
  private metronome: Tone.Player | null = null;
  private transport: typeof Tone.Transport = Tone.Transport;
  private currentSession: PerformanceSession | null = null;
  private expectedNoteIndex = 0;
  private isPlaying = false;

  async initialize(): Promise<void> {
    await Tone.start();
    
    // Create a simple metronome sound using oscillator
    const metronomeBuffer = await this.createMetronomeBuffer();
    this.metronome = new Tone.Player(metronomeBuffer).toDestination();
  }

  private async createMetronomeBuffer(): Promise<AudioBuffer> {
    const context = Tone.context.rawContext;
    const sampleRate = context.sampleRate;
    const duration = 0.1; // 100ms click
    const buffer = context.createBuffer(1, duration * sampleRate, sampleRate);
    const data = buffer.getChannelData(0);
    
    // Generate a simple click sound
    for (let i = 0; i < data.length; i++) {
      const envelope = Math.exp(-i / (sampleRate * 0.01)); // Quick decay
      data[i] = Math.sin(2 * Math.PI * 800 * i / sampleRate) * envelope * 0.3;
    }
    
    return buffer;
  }

  startSession(config: PlaybackConfig, tabData: TabMeasure[]): PerformanceSession {
    if (this.currentSession) {
      this.endSession();
    }

    this.transport.bpm.value = config.bpm;
    this.transport.timeSignature = config.timeSignature;
    this.expectedNoteIndex = 0;

    this.currentSession = {
      config,
      tabData,
      startTimestamp: Date.now(),
      pitchHistory: [],
      timingAnalyses: [],
      mistakes: []
    };

    if (config.metronomeEnabled && this.metronome) {
      this.setupMetronome(config);
    }

    this.transport.start();
    this.isPlaying = true;

    return this.currentSession;
  }

  private setupMetronome(config: PlaybackConfig): void {
    if (!this.metronome) return;

    // Schedule metronome clicks
    this.transport.scheduleRepeat((time) => {
      this.metronome!.start(time);
    }, '4n'); // Quarter note intervals
  }

  endSession(): PerformanceSession | null {
    if (!this.currentSession) return null;

    this.transport.stop();
    this.transport.cancel();
    this.isPlaying = false;

    this.currentSession.endTimestamp = Date.now();
    const session = this.currentSession;
    this.currentSession = null;

    return session;
  }

  // Process detected pitch and compare with expected notes
  processPitchDetection(pitchResult: PitchDetectionResult): void {
    if (!this.currentSession || !this.isPlaying) return;

    this.currentSession.pitchHistory.push(pitchResult);

    const currentTime = this.getCurrentPlaybackTime();
    const expectedNote = this.getExpectedNoteAtTime(currentTime);

    if (expectedNote) {
      const timingAnalysis = this.analyzeNoteTiming(pitchResult, expectedNote, currentTime);
      this.currentSession.timingAnalyses.push(timingAnalysis);

      // Check for pitch accuracy
      const pitchMatch = this.comparePitches(pitchResult.note, expectedNote.expectedNote);
      
      if (!pitchMatch) {
        const mistake: MistakeEvent = {
          timestamp: pitchResult.timestamp,
          type: 'pitch',
          expected: expectedNote.expectedNote,
          actual: pitchResult.note,
          measure: expectedNote.measure,
          beat: expectedNote.beat,
          confidence: pitchResult.confidence
        };
        this.currentSession.mistakes.push(mistake);
      }

      // Check for timing accuracy
      if (Math.abs(timingAnalysis.offset) > 100) { // 100ms tolerance
        const mistake: MistakeEvent = {
          timestamp: pitchResult.timestamp,
          type: 'timing',
          expected: expectedNote.expectedNote,
          actual: pitchResult.note,
          measure: expectedNote.measure,
          beat: expectedNote.beat,
          confidence: pitchResult.confidence
        };
        this.currentSession.mistakes.push(mistake);
      }

      // Advance to next expected note if this one is close enough
      if (pitchMatch && Math.abs(timingAnalysis.offset) < 200) {
        this.expectedNoteIndex++;
      }
    }
  }

  private getCurrentPlaybackTime(): number {
    return parseFloat(this.transport.seconds.toFixed(3));
  }

  private getExpectedNoteAtTime(currentTime: number): TabNote | null {
    if (!this.currentSession) return null;

    const beatsPerSecond = this.currentSession.config.bpm / 60;
    const currentBeat = currentTime * beatsPerSecond;

    // Find the note that should be playing around this time
    for (const measure of this.currentSession.tabData) {
      for (const note of measure.notes) {
        const noteBeat = (measure.number - 1) * this.currentSession.config.timeSignature[0] + note.startTime;
        const noteEndBeat = noteBeat + note.duration;
        
        // Allow some tolerance for note detection
        if (currentBeat >= noteBeat - 0.5 && currentBeat <= noteEndBeat + 0.5) {
          return note;
        }
      }
    }

    return null;
  }

  private analyzeNoteTiming(
    pitchResult: PitchDetectionResult,
    expectedNote: TabNote,
    currentTime: number
  ): TimingAnalysis {
    const beatsPerSecond = this.currentSession!.config.bpm / 60;
    const expectedBeat = (expectedNote.measure - 1) * this.currentSession!.config.timeSignature[0] + expectedNote.startTime;
    const expectedTime = this.currentSession!.startTimestamp + (expectedBeat / beatsPerSecond) * 1000;
    
    return {
      timestamp: pitchResult.timestamp,
      expectedTime,
      offset: pitchResult.timestamp - expectedTime,
      category: Math.abs(pitchResult.timestamp - expectedTime) <= 50 ? 'on-time' :
                pitchResult.timestamp < expectedTime ? 'early' : 'late'
    };
  }

  private comparePitches(detectedNote: string, expectedNote: string): boolean {
    // Normalize notes for comparison (handle enharmonic equivalents)
    const normalizeNote = (note: string): string => {
      const enharmonics: Record<string, string> = {
        'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb'
      };
      
      const normalized = note.replace(/[0-9]/g, ''); // Remove octave
      return enharmonics[normalized] || normalized;
    };

    return normalizeNote(detectedNote) === normalizeNote(expectedNote);
  }

  // Convert guitar tablature to expected notes
  static convertTabToNotes(
    tabData: string,
    bpm: number,
    timeSignature: [number, number] = [4, 4]
  ): TabMeasure[] {
    // This is a simplified parser - in practice, you'd need a more sophisticated
    // parser based on your tab format (MusicXML, Guitar Pro, etc.)
    
    // Standard guitar tuning (low to high): E2, A2, D3, G3, B3, E4
    const stringTuning = [
      ['E2', 'F2', 'F#2', 'G2', 'G#2', 'A2', 'A#2', 'B2', 'C3', 'C#3', 'D3', 'D#3', 'E3'],
      ['A2', 'A#2', 'B2', 'C3', 'C#3', 'D3', 'D#3', 'E3', 'F3', 'F#3', 'G3', 'G#3', 'A3'],
      ['D3', 'D#3', 'E3', 'F3', 'F#3', 'G3', 'G#3', 'A3', 'A#3', 'B3', 'C4', 'C#4', 'D4'],
      ['G3', 'G#3', 'A3', 'A#3', 'B3', 'C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4'],
      ['B3', 'C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4'],
      ['E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4', 'C5', 'C#5', 'D5', 'D#5', 'E5']
    ];

    // Mock conversion - replace with actual tab parsing logic
    const measures: TabMeasure[] = [];
    
    // Example: create a simple C major scale
    const notes: TabNote[] = [
      { fret: 3, string: 5, expectedNote: 'C4', startTime: 0, duration: 1, measure: 1, beat: 1 },
      { fret: 0, string: 4, expectedNote: 'D4', startTime: 1, duration: 1, measure: 1, beat: 2 },
      { fret: 2, string: 4, expectedNote: 'E4', startTime: 2, duration: 1, measure: 1, beat: 3 },
      { fret: 3, string: 4, expectedNote: 'F4', startTime: 3, duration: 1, measure: 1, beat: 4 }
    ];

    measures.push({
      number: 1,
      timeSignature,
      notes
    });

    return measures;
  }

  getCurrentSession(): PerformanceSession | null {
    return this.currentSession;
  }

  // Generate performance summary for PlaybackSession model
  generateSessionSummary(): {
    accuracy: number;
    timingCategory: string;
    avgTimingOffset: number;
    totalNotesPlayed: number;
    correctNotes: number;
    incorrectNotes: number;
    missedNotes: number;
    sessionDuration: number;
    mistakeTimestamps: MistakeEvent[];
  } | null {
    if (!this.currentSession) return null;

    const session = this.currentSession;
    const pitchMistakes = session.mistakes.filter(m => m.type === 'pitch');
    const totalNotes = session.pitchHistory.length;
    const incorrectNotes = pitchMistakes.length;
    const correctNotes = totalNotes - incorrectNotes;
    
    const accuracy = totalNotes > 0 ? correctNotes / totalNotes : 0;
    
    const avgOffset = session.timingAnalyses.length > 0 
      ? session.timingAnalyses.reduce((sum, t) => sum + Math.abs(t.offset), 0) / session.timingAnalyses.length
      : 0;

    const timingCategories = session.timingAnalyses.map(t => t.category);
    const onTime = timingCategories.filter(c => c === 'on-time').length;
    const early = timingCategories.filter(c => c === 'early').length;
    const late = timingCategories.filter(c => c === 'late').length;
    
    let timingCategory = 'mixed';
    if (onTime / timingCategories.length >= 0.7) timingCategory = 'on-time';
    else if (early > late * 1.5) timingCategory = 'ahead';
    else if (late > early * 1.5) timingCategory = 'behind';

    const sessionDuration = session.endTimestamp 
      ? Math.round((session.endTimestamp - session.startTimestamp) / 1000)
      : Math.round((Date.now() - session.startTimestamp) / 1000);

    return {
      accuracy,
      timingCategory,
      avgTimingOffset: avgOffset,
      totalNotesPlayed: totalNotes,
      correctNotes,
      incorrectNotes,
      missedNotes: 0, // TODO: implement missed note detection
      sessionDuration,
      mistakeTimestamps: session.mistakes
    };
  }

  cleanup(): void {
    this.endSession();
    
    if (this.metronome) {
      this.metronome.dispose();
      this.metronome = null;
    }
  }
}

export const timingService = new TimingService();