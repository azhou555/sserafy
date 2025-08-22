import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AudioProcessingService } from '../audioProcessingService';

// Mock Web APIs
Object.defineProperty(window, 'AudioContext', {
  writable: true,
  value: vi.fn().mockImplementation(() => ({
    createAnalyser: vi.fn(() => ({
      fftSize: 4096,
      smoothingTimeConstant: 0,
      getFloatTimeDomainData: vi.fn(),
      disconnect: vi.fn()
    })),
    createMediaStreamSource: vi.fn(() => ({
      connect: vi.fn(),
      disconnect: vi.fn()
    })),
    sampleRate: 44100
  }))
});

Object.defineProperty(navigator, 'mediaDevices', {
  writable: true,
  value: {
    getUserMedia: vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: vi.fn() }]
    })
  }
});

// Mock Tone.js
vi.mock('tone', () => ({
  start: vi.fn().mockResolvedValue(undefined),
  context: {
    rawContext: {
      createAnalyser: vi.fn(),
      createMediaStreamSource: vi.fn(),
      sampleRate: 44100
    }
  }
}));

describe('AudioProcessingService', () => {
  let audioService: AudioProcessingService;

  beforeEach(() => {
    audioService = new AudioProcessingService();
    vi.clearAllMocks();
  });

  afterEach(() => {
    audioService.cleanup();
  });

  describe('initialization', () => {
    it('should initialize successfully', async () => {
      await expect(audioService.initialize()).resolves.not.toThrow();
    });

    it('should throw error if audio input not supported', async () => {
      Object.defineProperty(navigator, 'mediaDevices', {
        writable: true,
        value: undefined
      });

      await expect(audioService.initialize()).rejects.toThrow('Audio input not supported');
    });
  });

  describe('pitch detection', () => {
    beforeEach(async () => {
      await audioService.initialize();
    });

    it('should return null when not listening', async () => {
      const result = await audioService.detectPitch();
      expect(result).toBeNull();
    });

    it('should detect pitch when listening with valid signal', async () => {
      await audioService.startListening();
      
      // Mock a strong signal with 440Hz (A4)
      const mockBuffer = new Float32Array(4096);
      const frequency = 440; // A4
      for (let i = 0; i < mockBuffer.length; i++) {
        mockBuffer[i] = Math.sin(2 * Math.PI * frequency * i / 44100) * 0.5;
      }

      // Mock the analyser to return our test signal
      const mockAnalyser = {
        fftSize: 4096,
        getFloatTimeDomainData: vi.fn((buffer) => {
          for (let i = 0; i < buffer.length; i++) {
            buffer[i] = mockBuffer[i];
          }
        })
      };
      
      (audioService as any).analyser = mockAnalyser;

      const result = await audioService.detectPitch();
      
      expect(result).not.toBeNull();
      expect(result?.frequency).toBeCloseTo(440, 10); // Allow some tolerance
      expect(result?.note).toBe('A4');
      expect(result?.confidence).toBeGreaterThan(0);
    });

    it('should return null for silence', async () => {
      await audioService.startListening();
      
      // Mock silence
      const mockAnalyser = {
        fftSize: 4096,
        getFloatTimeDomainData: vi.fn((buffer) => {
          buffer.fill(0); // Complete silence
        })
      };
      
      (audioService as any).analyser = mockAnalyser;

      const result = await audioService.detectPitch();
      expect(result).toBeNull();
    });
  });

  describe('chord detection', () => {
    it('should return null for insufficient pitch history', async () => {
      const emptyHistory: any[] = [];
      const result = await audioService.detectChord(emptyHistory);
      expect(result).toBeNull();
    });

    it('should return null for single note', async () => {
      const singleNoteHistory = [
        { frequency: 440, confidence: 0.9, note: 'A4', timestamp: Date.now() }
      ];
      const result = await audioService.detectChord(singleNoteHistory);
      expect(result).toBeNull();
    });

    it('should detect C major chord', async () => {
      const now = Date.now();
      const cMajorHistory = [
        { frequency: 261.63, confidence: 0.8, note: 'C4', timestamp: now - 100 },
        { frequency: 329.63, confidence: 0.8, note: 'E4', timestamp: now - 50 },
        { frequency: 392.00, confidence: 0.8, note: 'G4', timestamp: now }
      ];

      const result = await audioService.detectChord(cMajorHistory);
      
      expect(result).not.toBeNull();
      expect(result?.chord).toBe('C');
      expect(result?.notes).toEqual(expect.arrayContaining(['C', 'E', 'G']));
      expect(result?.confidence).toBeCloseTo(0.8, 1);
    });

    it('should handle old pitch data by filtering it out', async () => {
      const now = Date.now();
      const mixedHistory = [
        { frequency: 261.63, confidence: 0.8, note: 'C4', timestamp: now - 1000 }, // Too old
        { frequency: 329.63, confidence: 0.8, note: 'E4', timestamp: now - 100 },
        { frequency: 392.00, confidence: 0.8, note: 'G4', timestamp: now }
      ];

      const result = await audioService.detectChord(mixedHistory, 500); // 500ms window
      expect(result).toBeNull(); // Should not detect chord due to insufficient recent notes
    });
  });

  describe('timing analysis', () => {
    it('should categorize timing as on-time within tolerance', () => {
      const actualTime = 1000;
      const expectedTime = 1025;
      
      const result = audioService.analyzeTimingAccuracy(actualTime, expectedTime, 50);
      
      expect(result.category).toBe('on-time');
      expect(result.offset).toBe(-25);
    });

    it('should categorize timing as early', () => {
      const actualTime = 1000;
      const expectedTime = 1100;
      
      const result = audioService.analyzeTimingAccuracy(actualTime, expectedTime, 50);
      
      expect(result.category).toBe('early');
      expect(result.offset).toBe(-100);
    });

    it('should categorize timing as late', () => {
      const actualTime = 1100;
      const expectedTime = 1000;
      
      const result = audioService.analyzeTimingAccuracy(actualTime, expectedTime, 50);
      
      expect(result.category).toBe('late');
      expect(result.offset).toBe(100);
    });
  });

  describe('accuracy calculation', () => {
    it('should calculate 100% accuracy for perfect performance', () => {
      const accuracy = audioService.calculateAccuracy(10, 10);
      expect(accuracy).toBe(1.0);
    });

    it('should calculate 75% accuracy', () => {
      const accuracy = audioService.calculateAccuracy(15, 20);
      expect(accuracy).toBe(0.75);
    });

    it('should return 0% accuracy for no correct notes', () => {
      const accuracy = audioService.calculateAccuracy(0, 10);
      expect(accuracy).toBe(0);
    });

    it('should handle zero total notes', () => {
      const accuracy = audioService.calculateAccuracy(0, 0);
      expect(accuracy).toBe(0);
    });
  });

  describe('overall timing categorization', () => {
    it('should categorize as on-time for mostly good timing', () => {
      const analyses = [
        { timestamp: 1000, expectedTime: 1000, offset: 10, category: 'on-time' as const },
        { timestamp: 2000, expectedTime: 2000, offset: -5, category: 'on-time' as const },
        { timestamp: 3000, expectedTime: 3000, offset: 15, category: 'on-time' as const },
        { timestamp: 4000, expectedTime: 4000, offset: 60, category: 'late' as const }
      ];
      
      const result = audioService.categorizeOverallTiming(analyses);
      expect(result).toBe('on-time');
    });

    it('should categorize as ahead for consistently early timing', () => {
      const analyses = [
        { timestamp: 1000, expectedTime: 1100, offset: -100, category: 'early' as const },
        { timestamp: 2000, expectedTime: 2150, offset: -150, category: 'early' as const },
        { timestamp: 3000, expectedTime: 3080, offset: -80, category: 'early' as const }
      ];
      
      const result = audioService.categorizeOverallTiming(analyses);
      expect(result).toBe('ahead');
    });

    it('should categorize as behind for consistently late timing', () => {
      const analyses = [
        { timestamp: 1100, expectedTime: 1000, offset: 100, category: 'late' as const },
        { timestamp: 2150, expectedTime: 2000, offset: 150, category: 'late' as const },
        { timestamp: 3080, expectedTime: 3000, offset: 80, category: 'late' as const }
      ];
      
      const result = audioService.categorizeOverallTiming(analyses);
      expect(result).toBe('behind');
    });

    it('should categorize as mixed for inconsistent timing', () => {
      const analyses = [
        { timestamp: 1100, expectedTime: 1000, offset: 100, category: 'late' as const },
        { timestamp: 1950, expectedTime: 2000, offset: -50, category: 'early' as const },
        { timestamp: 3100, expectedTime: 3000, offset: 100, category: 'late' as const },
        { timestamp: 3950, expectedTime: 4000, offset: -50, category: 'early' as const }
      ];
      
      const result = audioService.categorizeOverallTiming(analyses);
      expect(result).toBe('mixed');
    });

    it('should return unknown for empty analyses', () => {
      const result = audioService.categorizeOverallTiming([]);
      expect(result).toBe('unknown');
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources without errors', () => {
      expect(() => audioService.cleanup()).not.toThrow();
    });

    it('should stop listening when cleaning up', async () => {
      await audioService.initialize();
      await audioService.startListening();
      
      const stopListeningSpy = vi.spyOn(audioService, 'stopListening');
      
      audioService.cleanup();
      
      expect(stopListeningSpy).toHaveBeenCalled();
    });
  });
});