import React, { useEffect, useRef, useState } from 'react';
import { MistakeEvent, TimingAnalysis } from '../services/audioProcessingService';

interface PerformanceFeedbackProps {
  isRecording: boolean;
  mistakes: MistakeEvent[];
  timingAnalyses: TimingAnalysis[];
  tabContainerRef: React.RefObject<HTMLDivElement>;
  currentMeasure?: number;
  currentBeat?: number;
}

interface MistakeOverlay {
  id: string;
  x: number;
  y: number;
  type: 'pitch' | 'timing' | 'missed';
  severity: 'low' | 'medium' | 'high';
  timestamp: number;
  message: string;
}

export const PerformanceFeedback: React.FC<PerformanceFeedbackProps> = ({
  isRecording,
  mistakes,
  timingAnalyses,
  tabContainerRef,
  currentMeasure = 1,
  currentBeat = 1
}) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const [mistakeOverlays, setMistakeOverlays] = useState<MistakeOverlay[]>([]);
  const [realtimeIndicators, setRealtimeIndicators] = useState<{
    accuracy: number;
    timing: string;
    lastNote: string;
  }>({
    accuracy: 100,
    timing: 'on-time',
    lastNote: ''
  });

  // Update real-time indicators
  useEffect(() => {
    if (mistakes.length === 0 && timingAnalyses.length === 0) return;

    const recentMistakes = mistakes.slice(-10); // Last 10 mistakes
    const recentTiming = timingAnalyses.slice(-10); // Last 10 timing analyses
    
    // Calculate rolling accuracy
    const totalRecentNotes = Math.max(recentTiming.length, 1);
    const correctNotes = totalRecentNotes - recentMistakes.filter(m => m.type === 'pitch').length;
    const accuracy = Math.round((correctNotes / totalRecentNotes) * 100);

    // Determine current timing trend
    const recentTimingCategories = recentTiming.map(t => t.category);
    const onTime = recentTimingCategories.filter(c => c === 'on-time').length;
    const early = recentTimingCategories.filter(c => c === 'early').length;
    const late = recentTimingCategories.filter(c => c === 'late').length;
    
    let timing = 'on-time';
    if (early > late && early > onTime) timing = 'rushing';
    else if (late > early && late > onTime) timing = 'dragging';
    else if (onTime < recentTimingCategories.length * 0.5) timing = 'inconsistent';

    setRealtimeIndicators({
      accuracy,
      timing,
      lastNote: mistakes[mistakes.length - 1]?.actual || ''
    });
  }, [mistakes, timingAnalyses]);

  // Convert mistakes to visual overlays
  useEffect(() => {
    if (!tabContainerRef.current) return;

    const overlays: MistakeOverlay[] = mistakes.map((mistake, index) => {
      const position = calculateMistakePosition(mistake, tabContainerRef.current!);
      const severity = calculateMistakeSeverity(mistake);
      const message = generateMistakeMessage(mistake);

      return {
        id: `mistake-${index}-${mistake.timestamp}`,
        x: position.x,
        y: position.y,
        type: mistake.type,
        severity,
        timestamp: mistake.timestamp,
        message
      };
    });

    setMistakeOverlays(overlays);
  }, [mistakes, tabContainerRef]);

  const calculateMistakePosition = (mistake: MistakeEvent, tabContainer: HTMLElement) => {
    // Calculate position based on the tab notation layout
    const tabNotation = tabContainer.querySelector('.tab-notation');
    if (!tabNotation) return { x: 0, y: 0 };
    
    const tabRect = tabNotation.getBoundingClientRect();
    const containerRect = tabContainer.getBoundingClientRect();
    
    // Calculate relative position within the tab area
    const relativeX = tabRect.left - containerRect.left;
    const relativeY = tabRect.top - containerRect.top;
    
    // Map mistake timing to position within tab
    const measure = mistake.measure || 1;
    const beat = mistake.beat || 1;
    
    // Calculate horizontal position (10%, 30%, 50%, 70% positions from the improved tab)
    const beatPositions = ['10%', '30%', '50%', '70%'];
    const positionIndex = Math.min(beat - 1, beatPositions.length - 1);
    const horizontalPercent = parseInt(beatPositions[positionIndex]) / 100;
    
    // Calculate position relative to tab notation area
    const x = relativeX + 40 + (tabRect.width - 80) * horizontalPercent; // 40px offset for string labels
    const y = relativeY + 60 + (Math.random() * 120); // Position within tab strings area
    
    return { x, y };
  };

  const calculateMistakeSeverity = (mistake: MistakeEvent): 'low' | 'medium' | 'high' => {
    if (mistake.type === 'timing') {
      // For timing mistakes, severity based on offset
      const offset = Math.abs(timingAnalyses.find(t => 
        Math.abs(t.timestamp - mistake.timestamp) < 100
      )?.offset || 0);
      
      if (offset < 100) return 'low';
      if (offset < 300) return 'medium';
      return 'high';
    }
    
    if (mistake.type === 'pitch') {
      // For pitch mistakes, severity based on confidence
      const confidence = mistake.confidence || 0;
      if (confidence > 0.8) return 'high'; // High confidence in wrong note
      if (confidence > 0.5) return 'medium';
      return 'low';
    }
    
    return 'medium';
  };

  const generateMistakeMessage = (mistake: MistakeEvent): string => {
    switch (mistake.type) {
      case 'pitch':
        return `Expected ${mistake.expected}, played ${mistake.actual}`;
      case 'timing':
        const timing = timingAnalyses.find(t => 
          Math.abs(t.timestamp - mistake.timestamp) < 100
        );
        const offset = timing?.offset || 0;
        const direction = offset > 0 ? 'late' : 'early';
        return `${direction} by ${Math.abs(offset).toFixed(0)}ms`;
      case 'missed':
        return `Missed note: ${mistake.expected}`;
      default:
        return 'Mistake detected';
    }
  };

  const getMistakeColor = (type: MistakeEvent['type'], severity: 'low' | 'medium' | 'high'): string => {
    const colors = {
      pitch: {
        low: 'bg-yellow-400',
        medium: 'bg-orange-500',
        high: 'bg-red-600'
      },
      timing: {
        low: 'bg-blue-400',
        medium: 'bg-blue-600',
        high: 'bg-purple-600'
      },
      missed: {
        low: 'bg-gray-400',
        medium: 'bg-gray-600',
        high: 'bg-black'
      }
    };
    return colors[type][severity];
  };

  const getAccuracyColor = (accuracy: number): string => {
    if (accuracy >= 90) return 'text-green-600';
    if (accuracy >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getTimingColor = (timing: string): string => {
    switch (timing) {
      case 'on-time': return 'text-green-600';
      case 'rushing': return 'text-blue-600';
      case 'dragging': return 'text-purple-600';
      case 'inconsistent': return 'text-orange-600';
      default: return 'text-gray-600';
    }
  };

  return (
    <div className="performance-feedback">
      {/* Add CSS for animations */}
      <style>{`
        @keyframes fadeInScale {
          0% {
            opacity: 0;
            transform: translate(-50%, -50%) scale(0.5);
          }
          50% {
            opacity: 1;
            transform: translate(-50%, -50%) scale(1.2);
          }
          100% {
            opacity: 0.8;
            transform: translate(-50%, -50%) scale(1);
          }
        }
      `}</style>
      
      {/* Real-time status indicators */}
      {isRecording && (
        <div className="fixed top-4 right-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-4 z-50">
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium">Recording</span>
            </div>
            
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>Accuracy:</span>
                <span className={`font-medium ${getAccuracyColor(realtimeIndicators.accuracy)}`}>
                  {realtimeIndicators.accuracy}%
                </span>
              </div>
              
              <div className="flex justify-between text-sm">
                <span>Timing:</span>
                <span className={`font-medium ${getTimingColor(realtimeIndicators.timing)}`}>
                  {realtimeIndicators.timing}
                </span>
              </div>
              
              {realtimeIndicators.lastNote && (
                <div className="flex justify-between text-sm">
                  <span>Last note:</span>
                  <span className="font-medium">{realtimeIndicators.lastNote}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mistake overlays on tab */}
      {mistakeOverlays.length > 0 && (
        <div 
          ref={overlayRef}
          className="absolute inset-0 pointer-events-none z-10"
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
        >
          {mistakeOverlays.slice(-10).map((overlay) => ( // Show only last 10 mistakes
            <div
              key={overlay.id}
              className={`absolute w-3 h-3 rounded-full border border-white shadow-md ${getMistakeColor(overlay.type, overlay.severity)} opacity-80`}
              style={{
                left: `${overlay.x}px`,
                top: `${overlay.y}px`,
                transform: 'translate(-50%, -50%)',
                animation: 'fadeInScale 0.3s ease-out'
              }}
              title={overlay.message}
            >
              {/* Smaller, cleaner type indicator */}
              <div className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-white rounded-full border border-gray-300 flex items-center justify-center">
                <span className="text-[6px] font-bold text-gray-700 leading-none">
                  {overlay.type === 'pitch' ? '♪' : overlay.type === 'timing' ? '⌚' : '?'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Current position indicator */}
      {isRecording && (
        <div className="fixed bottom-4 left-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-2 z-50">
          <div className="text-sm">
            <span className="font-medium">Measure {currentMeasure}</span>
            <span className="mx-1">•</span>
            <span>Beat {currentBeat}</span>
          </div>
        </div>
      )}

      {/* Legend for mistake types */}
      {mistakeOverlays.length > 0 && (
        <div className="fixed bottom-4 right-4 bg-white dark:bg-gray-800 rounded-lg shadow-lg p-3 z-40">
          <h3 className="text-xs font-medium mb-2 text-gray-700 dark:text-gray-300">Feedback Legend</h3>
          <div className="space-y-1 text-xs">
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-red-600 rounded-full flex items-center justify-center">
                <span className="text-[8px] text-white">♪</span>
              </div>
              <span className="text-gray-600 dark:text-gray-400">Pitch</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-purple-600 rounded-full flex items-center justify-center">
                <span className="text-[8px] text-white">⌚</span>
              </div>
              <span className="text-gray-600 dark:text-gray-400">Timing</span>
            </div>
            <div className="flex items-center space-x-2">
              <div className="w-3 h-3 bg-gray-600 rounded-full flex items-center justify-center">
                <span className="text-[8px] text-white">?</span>
              </div>
              <span className="text-gray-600 dark:text-gray-400">Missed</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PerformanceFeedback;