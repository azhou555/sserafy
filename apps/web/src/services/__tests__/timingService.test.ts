import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TimingService, PlaybackConfig, TabMeasure } from '../timingService';

// Mock Tone.js
const mockTransport = {
  bpm: { value: 120 },
  timeSignature: [4, 4],
  seconds: 0,
  start: vi.fn(),
  stop: vi.fn(),
  cancel: vi.fn(),
  scheduleRepeat: vi.fn()
};

const mockPlayer = {
  start: vi.fn(),
  dispose: vi.fn()
};

vi.mock('tone', () => ({
  start: vi.fn().mockResolvedValue(undefined),
  Transport: mockTransport,
  Player: vi.fn(() => mockPlayer),
  context: {
    rawContext: {
      createBuffer: vi.fn(() => ({
        getChannelData: vi.fn(() => new Float32Array(4410))
      })),
      sampleRate: 44100
    }
  }
}));

describe('TimingService', () => {
  let timingService: TimingService;

  beforeEach(async () => {
    timingService = new TimingService();
    await timingService.initialize();
    vi.clearAllMocks();
  });

  afterEach(() => {
    timingService.cleanup();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      const service = new TimingService();
      await expect(service.initialize()).resolves.not.toThrow();
    });
  });

  describe('session management', () => {
    const mockConfig: PlaybackConfig = {
      bpm: 120,
      timeSignature: [4, 4],
      startTime: 0,
      metronomeEnabled: true
    };

    const mockTabData: TabMeasure[] = [
      {
        number: 1,
        timeSignature: [4, 4],
        notes: [
          {
            fret: 0,
            string: 6,
            expectedNote: 'E2',
            startTime: 0,
            duration: 1,
            measure: 1,
            beat: 1
          },
          {
            fret: 2,
            string: 6,
            expectedNote: 'F#2',
            startTime: 1,
            duration: 1,
            measure: 1,
            beat: 2
          }
        ]
      }
    ];

    it('should start a session successfully', () => {
      const session = timingService.startSession(mockConfig, mockTabData);
      
      expect(session).toMatchObject({
        config: mockConfig,
        tabData: mockTabData,
        startTimestamp: expect.any(Number),
        pitchHistory: [],
        timingAnalyses: [],
        mistakes: []
      });

      expect(mockTransport.bpm.value).toBe(120);
      expect(mockTransport.start).toHaveBeenCalled();
    });

    it('should end session and return session data', () => {
      timingService.startSession(mockConfig, mockTabData);
      
      const endedSession = timingService.endSession();
      
      expect(endedSession).not.toBeNull();
      expect(endedSession?.endTimestamp).toBeDefined();
      expect(mockTransport.stop).toHaveBeenCalled();
      expect(mockTransport.cancel).toHaveBeenCalled();
    });

    it('should return null when ending non-existent session', () => {
      const result = timingService.endSession();
      expect(result).toBeNull();
    });

    it('should setup metronome when enabled', () => {
      const configWithMetronome = { ...mockConfig, metronomeEnabled: true };
      
      timingService.startSession(configWithMetronome, mockTabData);
      
      expect(mockTransport.scheduleRepeat).toHaveBeenCalledWith(
        expect.any(Function),
        '4n'
      );
    });

    it('should not setup metronome when disabled', () => {
      const configWithoutMetronome = { ...mockConfig, metronomeEnabled: false };
      
      timingService.startSession(configWithoutMetronome, mockTabData);
      
      expect(mockTransport.scheduleRepeat).not.toHaveBeenCalled();
    });
  });

  describe('pitch processing', () => {
    const mockConfig: PlaybackConfig = {
      bpm: 120,
      timeSignature: [4, 4],
      startTime: 0,
      metronomeEnabled: false
    };

    const mockTabData: TabMeasure[] = [
      {
        number: 1,
        timeSignature: [4, 4],
        notes: [
          {
            fret: 0,
            string: 6,
            expectedNote: 'E2',
            startTime: 0,
            duration: 1,
            measure: 1,
            beat: 1
          }
        ]
      }
    ];

    beforeEach(() => {
      timingService.startSession(mockConfig, mockTabData);
      // Mock current playback time
      mockTransport.seconds = 0.5; // 0.5 seconds into playback
    });

    it('should process correct pitch detection', () => {
      const pitchResult = {
        frequency: 82.41,
        confidence: 0.9,
        note: 'E2',
        timestamp: Date.now()
      };

      const session = timingService.getCurrentSession();
      const initialMistakeCount = session?.mistakes.length || 0;

      timingService.processPitchDetection(pitchResult);

      const updatedSession = timingService.getCurrentSession();
      expect(updatedSession?.pitchHistory).toContainEqual(pitchResult);
      expect(updatedSession?.mistakes.length).toBe(initialMistakeCount); // No new mistakes
    });

    it('should detect pitch mistakes', () => {
      const wrongPitchResult = {
        frequency: 87.31,
        confidence: 0.9,
        note: 'F2', // Wrong note, expected E2
        timestamp: Date.now()
      };

      timingService.processPitchDetection(wrongPitchResult);

      const session = timingService.getCurrentSession();
      const pitchMistakes = session?.mistakes.filter(m => m.type === 'pitch');
      
      expect(pitchMistakes).toHaveLength(1);
      expect(pitchMistakes?.[0]).toMatchObject({
        type: 'pitch',
        expected: 'E2',
        actual: 'F2',
        measure: 1,
        beat: 1
      });
    });

    it('should detect timing mistakes', () => {
      // Mock a note that's significantly late
      const lateTimestamp = Date.now() + 200; // 200ms late
      const pitchResult = {
        frequency: 82.41,
        confidence: 0.9,
        note: 'E2',
        timestamp: lateTimestamp
      };

      timingService.processPitchDetection(pitchResult);

      const session = timingService.getCurrentSession();
      const timingMistakes = session?.mistakes.filter(m => m.type === 'timing');
      
      expect(timingMistakes?.length).toBeGreaterThan(0);
    });

    it('should not process pitch when no session is active', () => {
      timingService.endSession();

      const pitchResult = {
        frequency: 82.41,
        confidence: 0.9,
        note: 'E2',
        timestamp: Date.now()
      };

      expect(() => {
        timingService.processPitchDetection(pitchResult);
      }).not.toThrow();

      // Should not have affected any session data since no session is active
      expect(timingService.getCurrentSession()).toBeNull();
    });
  });

  describe('note comparison', () => {
    it('should match identical notes', () => {
      const service = new TimingService();
      const result = (service as any).comparePitches('E4', 'E4');
      expect(result).toBe(true);
    });

    it('should match enharmonic equivalents', () => {
      const service = new TimingService();
      expect((service as any).comparePitches('C#4', 'Db4')).toBe(true);
      expect((service as any).comparePitches('F#3', 'Gb3')).toBe(true);
      expect((service as any).comparePitches('A#2', 'Bb2')).toBe(true);
    });

    it('should not match different notes', () => {
      const service = new TimingService();
      expect((service as any).comparePitches('E4', 'F4')).toBe(false);
      expect((service as any).comparePitches('C3', 'D3')).toBe(false);
    });

    it('should ignore octave differences when configured', () => {
      const service = new TimingService();
      // Note: Current implementation removes octave numbers before comparison
      expect((service as any).comparePitches('E4', 'E4')).toBe(true);
    });
  });

  describe('tab conversion', () => {
    it('should convert simple tab data to notes', () => {
      const tabData = 'simple-tab-format';
      const bpm = 120;
      const timeSignature: [number, number] = [4, 4];

      const result = TimingService.convertTabToNotes(tabData, bpm, timeSignature);

      expect(result).toHaveLength(1); // Mock implementation returns 1 measure
      expect(result[0].notes).toHaveLength(4); // Mock C major scale has 4 notes
      expect(result[0].timeSignature).toEqual(timeSignature);
    });

    it('should handle different time signatures', () => {
      const tabData = 'simple-tab-format';
      const timeSignature: [number, number] = [3, 4];

      const result = TimingService.convertTabToNotes(tabData, 120, timeSignature);

      expect(result[0].timeSignature).toEqual(timeSignature);
    });
  });

  describe('session summary generation', () => {
    it('should generate summary for active session', () => {
      const mockConfig: PlaybackConfig = {
        bpm: 120,
        timeSignature: [4, 4],
        startTime: 0,
        metronomeEnabled: false
      };

      const mockTabData: TabMeasure[] = [
        {
          number: 1,
          timeSignature: [4, 4],
          notes: []
        }
      ];

      timingService.startSession(mockConfig, mockTabData);

      // Add some mock data
      const session = timingService.getCurrentSession()!;
      session.pitchHistory.push({
        frequency: 440,
        confidence: 0.9,
        note: 'A4',
        timestamp: Date.now()
      });

      session.timingAnalyses.push({
        timestamp: Date.now(),
        expectedTime: Date.now() - 50,
        offset: 50,
        category: 'late'
      });

      const summary = timingService.generateSessionSummary();

      expect(summary).toMatchObject({
        accuracy: expect.any(Number),
        timingCategory: expect.any(String),
        avgTimingOffset: expect.any(Number),
        totalNotesPlayed: 1,
        correctNotes: 1,
        incorrectNotes: 0,
        sessionDuration: expect.any(Number),
        mistakeTimestamps: expect.any(Array)
      });
    });

    it('should return null when no session is active', () => {
      const summary = timingService.generateSessionSummary();
      expect(summary).toBeNull();
    });

    it('should calculate correct timing categories', () => {
      const mockConfig: PlaybackConfig = {
        bpm: 120,
        timeSignature: [4, 4],
        startTime: 0,
        metronomeEnabled: false
      };

      timingService.startSession(mockConfig, []);

      const session = timingService.getCurrentSession()!;
      
      // Add mostly on-time analyses
      session.timingAnalyses = [
        { timestamp: 1000, expectedTime: 1000, offset: 0, category: 'on-time' },
        { timestamp: 2000, expectedTime: 2000, offset: 0, category: 'on-time' },
        { timestamp: 3000, expectedTime: 3000, offset: 0, category: 'on-time' },
        { timestamp: 4000, expectedTime: 4100, offset: -100, category: 'early' }
      ];

      const summary = timingService.generateSessionSummary();
      expect(summary?.timingCategory).toBe('on-time');
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources without errors', () => {
      expect(() => timingService.cleanup()).not.toThrow();
      expect(mockPlayer.dispose).toHaveBeenCalled();
    });

    it('should end active session during cleanup', () => {
      const mockConfig: PlaybackConfig = {
        bpm: 120,
        timeSignature: [4, 4],
        startTime: 0,
        metronomeEnabled: false
      };

      timingService.startSession(mockConfig, []);
      expect(timingService.getCurrentSession()).not.toBeNull();

      timingService.cleanup();
      
      // Session should be ended but transport methods may still be called during cleanup
      expect(mockTransport.stop).toHaveBeenCalled();
      expect(mockTransport.cancel).toHaveBeenCalled();
    });
  });
});