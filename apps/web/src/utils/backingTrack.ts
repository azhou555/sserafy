// Backing track functionality for practice mode
import { getAudioSynthesizer } from './audioSynthesis';

export interface ChordProgression {
  chords: string[];
  beatsPerChord: number;
}

export class BackingTrackPlayer {
  private audioContext: AudioContext | null = null;
  private metronomeGain: GainNode | null = null;
  private isPlaying = false;
  private intervalId: NodeJS.Timeout | null = null;
  private currentChordIndex = 0;
  private currentBeat = 1;
  private synthesizer = getAudioSynthesizer();

  // Common chord progressions for guitar
  private static CHORD_PROGRESSIONS: { [key: string]: ChordProgression } = {
    'I-V-vi-IV': {
      chords: ['C', 'G', 'Am', 'F'],
      beatsPerChord: 4
    },
    'vi-IV-I-V': {
      chords: ['Am', 'F', 'C', 'G'],
      beatsPerChord: 4
    },
    'I-vi-IV-V': {
      chords: ['C', 'Am', 'F', 'G'],
      beatsPerChord: 4
    },
    '12-bar-blues': {
      chords: ['E', 'E', 'E', 'E', 'A', 'A', 'E', 'E', 'B7', 'A', 'E', 'B7'],
      beatsPerChord: 4
    }
  };

  // Chord note frequencies (simplified triads)
  private static CHORD_NOTES: { [key: string]: number[] } = {
    'C': [261.63, 329.63, 392.00], // C-E-G
    'G': [196.00, 246.94, 293.66], // G-B-D
    'Am': [220.00, 261.63, 329.63], // A-C-E
    'F': [174.61, 220.00, 261.63], // F-A-C
    'E': [164.81, 207.65, 246.94], // E-G#-B
    'A': [220.00, 277.18, 329.63], // A-C#-E
    'B7': [246.94, 293.66, 369.99, 415.30], // B-D#-F#-A
    'D': [146.83, 185.00, 220.00], // D-F#-A
    'Em': [164.81, 196.00, 246.94] // E-G-B
  };

  constructor() {
    this.initializeAudioContext();
  }

  private initializeAudioContext() {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;

      this.audioContext = new AudioContextClass();
      this.metronomeGain = this.audioContext.createGain();
      this.metronomeGain.connect(this.audioContext.destination);
      this.metronomeGain.gain.value = 0.3; // Moderate volume for metronome
    } catch (error) {
      console.error('Failed to initialize backing track audio context:', error);
    }
  }

  async startMetronome(bpm: number = 120) {
    if (!this.audioContext || this.isPlaying) return;

    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.isPlaying = true;
      const beatInterval = (60 / bpm) * 1000; // Convert BPM to milliseconds

      this.intervalId = setInterval(() => {
        this.playMetronomeClick();
      }, beatInterval);

      console.log(`🥁 Metronome started at ${bpm} BPM`);
    } catch (error) {
      console.error('Failed to start metronome:', error);
    }
  }

  async startBackingTrack(bpm: number = 120, progressionName: string = 'I-V-vi-IV') {
    if (!this.audioContext || this.isPlaying) return;

    const progression = BackingTrackPlayer.CHORD_PROGRESSIONS[progressionName];
    if (!progression) {
      console.warn('Unknown chord progression:', progressionName);
      return;
    }

    try {
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      this.isPlaying = true;
      this.currentChordIndex = 0;
      this.currentBeat = 1;

      const beatInterval = (60 / bpm) * 1000;

      this.intervalId = setInterval(() => {
        // Play metronome click
        this.playMetronomeClick();

        // Play chord on beat 1 of each measure
        if (this.currentBeat === 1) {
          const currentChord = progression.chords[this.currentChordIndex];
          this.playChord(currentChord);
        }

        // Advance beat and chord
        this.currentBeat++;
        if (this.currentBeat > progression.beatsPerChord) {
          this.currentBeat = 1;
          this.currentChordIndex = (this.currentChordIndex + 1) % progression.chords.length;
        }
      }, beatInterval);

      console.log(`🎸 Backing track started: ${progressionName} at ${bpm} BPM`);
    } catch (error) {
      console.error('Failed to start backing track:', error);
    }
  }

  private playMetronomeClick() {
    if (!this.audioContext || !this.metronomeGain) return;

    const now = this.audioContext.currentTime;
    const osc = this.audioContext.createOscillator();
    const gain = this.audioContext.createGain();

    osc.type = 'square';
    osc.frequency.value = this.currentBeat === 1 ? 800 : 600; // Accent on beat 1
    
    gain.gain.setValueAtTime(0, now);
    gain.gain.exponentialRampToValueAtTime(0.1, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.metronomeGain);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playChord(chordName: string) {
    const notes = BackingTrackPlayer.CHORD_NOTES[chordName];
    if (!notes || !this.audioContext) return;

    const now = this.audioContext.currentTime;
    const duration = 0.8; // 800ms chord sustain

    notes.forEach((frequency, index) => {
      const osc = this.audioContext!.createOscillator();
      const gain = this.audioContext!.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = frequency;

      // Stagger chord notes slightly for more realistic sound
      const delay = index * 0.02;
      const startTime = now + delay;

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.exponentialRampToValueAtTime(0.05, startTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.02, startTime + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

      osc.connect(gain);
      gain.connect(this.audioContext!.destination);

      osc.start(startTime);
      osc.stop(startTime + duration);
    });
  }

  stop() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    
    this.isPlaying = false;
    this.currentChordIndex = 0;
    this.currentBeat = 1;

    console.log('🛑 Backing track/metronome stopped');
  }

  get playing(): boolean {
    return this.isPlaying;
  }

  dispose() {
    this.stop();
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
      this.metronomeGain = null;
    }
  }

  static getAvailableProgressions(): string[] {
    return Object.keys(BackingTrackPlayer.CHORD_PROGRESSIONS);
  }
}

// Singleton instance
let backingTrackPlayer: BackingTrackPlayer | null = null;

export function getBackingTrackPlayer(): BackingTrackPlayer {
  if (!backingTrackPlayer) {
    backingTrackPlayer = new BackingTrackPlayer();
  }
  return backingTrackPlayer;
}

export function disposeBackingTrackPlayer() {
  if (backingTrackPlayer) {
    backingTrackPlayer.dispose();
    backingTrackPlayer = null;
  }
}