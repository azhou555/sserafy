// Types for the performance feedback system
export interface MistakeEvent {
  timestamp: number;
  type: 'pitch' | 'timing' | 'missed';
  expected?: string;
  actual?: string;
  measure?: number;
  beat?: number;
  confidence?: number;
}

export interface TimingAnalysis {
  timestamp: number;
  expectedTime: number;
  offset: number;
  category: 'early' | 'late' | 'on-time';
}