import React from 'react';
import { MistakeEvent } from '../services/audioProcessingService';

interface SessionSummaryData {
  accuracy: number;
  timingCategory: string;
  avgTimingOffset: number;
  totalNotesPlayed: number;
  correctNotes: number;
  incorrectNotes: number;
  missedNotes: number;
  sessionDuration: number;
  mistakeTimestamps: MistakeEvent[];
  tabTitle: string;
  tabArtist: string;
  bpm?: number;
  practiceMode: string;
}

interface SessionSummaryProps {
  sessionData: SessionSummaryData;
  onReplay?: () => void;
  onNewSession?: () => void;
  onViewHistory?: () => void;
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  sessionData,
  onReplay,
  onNewSession,
  onViewHistory
}) => {
  const {
    accuracy,
    timingCategory,
    avgTimingOffset,
    totalNotesPlayed,
    correctNotes,
    incorrectNotes,
    missedNotes,
    sessionDuration,
    mistakeTimestamps,
    tabTitle,
    tabArtist,
    bpm,
    practiceMode
  } = sessionData;

  const getAccuracyGrade = (accuracy: number): { grade: string; color: string } => {
    if (accuracy >= 0.95) return { grade: 'A+', color: 'text-green-600' };
    if (accuracy >= 0.9) return { grade: 'A', color: 'text-green-500' };
    if (accuracy >= 0.85) return { grade: 'B+', color: 'text-lime-500' };
    if (accuracy >= 0.8) return { grade: 'B', color: 'text-yellow-500' };
    if (accuracy >= 0.75) return { grade: 'B-', color: 'text-yellow-600' };
    if (accuracy >= 0.7) return { grade: 'C+', color: 'text-orange-500' };
    if (accuracy >= 0.65) return { grade: 'C', color: 'text-orange-600' };
    return { grade: 'F', color: 'text-red-600' };
  };

  const getTimingFeedback = (category: string, offset: number): { message: string; color: string } => {
    switch (category) {
      case 'on-time':
        return { message: 'Excellent timing!', color: 'text-green-600' };
      case 'ahead':
        return { message: `Rushing by ${offset.toFixed(0)}ms on average`, color: 'text-blue-600' };
      case 'behind':
        return { message: `Dragging by ${offset.toFixed(0)}ms on average`, color: 'text-purple-600' };
      case 'mixed':
        return { message: 'Inconsistent timing - focus on steady rhythm', color: 'text-orange-600' };
      default:
        return { message: 'Keep practicing!', color: 'text-gray-600' };
    }
  };

  const formatDuration = (seconds: number): string => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  const groupMistakesByType = (mistakes: MistakeEvent[]) => {
    const grouped = mistakes.reduce((acc, mistake) => {
      if (!acc[mistake.type]) acc[mistake.type] = [];
      acc[mistake.type].push(mistake);
      return acc;
    }, {} as Record<string, MistakeEvent[]>);

    return grouped;
  };

  const getMistakeTypeColor = (type: string): string => {
    switch (type) {
      case 'pitch': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'timing': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'missed': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
      default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    }
  };

  const getProgressBarColor = (accuracy: number): string => {
    if (accuracy >= 0.9) return 'bg-green-500';
    if (accuracy >= 0.8) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const accuracyGrade = getAccuracyGrade(accuracy);
  const timingFeedback = getTimingFeedback(timingCategory, avgTimingOffset);
  const groupedMistakes = groupMistakesByType(mistakeTimestamps);

  return (
    <div className="session-summary max-w-4xl mx-auto p-6 bg-white dark:bg-gray-800 rounded-lg shadow-lg">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Session Complete!
        </h1>
        <div className="text-lg text-gray-600 dark:text-gray-400">
          <span className="font-medium">{tabTitle}</span> by {tabArtist}
        </div>
        <div className="text-sm text-gray-500 dark:text-gray-500 mt-1">
          {formatDuration(sessionDuration)} • {practiceMode}
          {bpm && ` • ${bpm} BPM`}
        </div>
      </div>

      {/* Overall Score */}
      <div className="text-center mb-8">
        <div className={`text-6xl font-bold ${accuracyGrade.color} mb-2`}>
          {accuracyGrade.grade}
        </div>
        <div className="text-2xl text-gray-700 dark:text-gray-300">
          {Math.round(accuracy * 100)}% Accuracy
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3 mt-4">
          <div
            className={`h-3 rounded-full ${getProgressBarColor(accuracy)} transition-all duration-1000 ease-out`}
            style={{ width: `${accuracy * 100}%` }}
          ></div>
        </div>
      </div>

      {/* Performance Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Notes Statistics */}
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Note Statistics
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600 dark:text-gray-400">Total Notes:</span>
              <span className="font-medium">{totalNotesPlayed}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-green-600">Correct:</span>
              <span className="font-medium text-green-600">{correctNotes}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-red-600">Incorrect:</span>
              <span className="font-medium text-red-600">{incorrectNotes}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Missed:</span>
              <span className="font-medium text-gray-600">{missedNotes}</span>
            </div>
          </div>
        </div>

        {/* Timing Analysis */}
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Timing Analysis
          </h3>
          <div className="space-y-3">
            <div className="text-center">
              <div className={`text-2xl font-bold ${timingFeedback.color} mb-2`}>
                {timingCategory.toUpperCase()}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                {timingFeedback.message}
              </div>
            </div>
            <div className="pt-3 border-t border-gray-200 dark:border-gray-700">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600 dark:text-gray-400">Avg Offset:</span>
                <span className="font-medium">
                  {avgTimingOffset.toFixed(0)}ms
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Mistakes Breakdown */}
        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Mistakes Breakdown
          </h3>
          <div className="space-y-2">
            {Object.entries(groupedMistakes).map(([type, mistakes]) => (
              <div key={type} className="flex items-center justify-between">
                <span className={`px-2 py-1 rounded text-sm font-medium capitalize ${getMistakeTypeColor(type)}`}>
                  {type}
                </span>
                <span className="font-medium">{mistakes.length}</span>
              </div>
            ))}
            {Object.keys(groupedMistakes).length === 0 && (
              <div className="text-center text-gray-500 dark:text-gray-400">
                No mistakes detected! 🎉
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Detailed Mistakes */}
      {mistakeTimestamps.length > 0 && (
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
            Detailed Mistakes
          </h3>
          <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 max-h-64 overflow-y-auto">
            <div className="space-y-2">
              {mistakeTimestamps.slice(0, 20).map((mistake, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between text-sm p-2 bg-white dark:bg-gray-800 rounded border-l-4 border-red-400"
                >
                  <div className="flex items-center space-x-3">
                    <span className={`px-2 py-1 rounded text-xs font-medium capitalize ${getMistakeTypeColor(mistake.type)}`}>
                      {mistake.type}
                    </span>
                    <span className="text-gray-600 dark:text-gray-400">
                      Measure {mistake.measure || '?'}, Beat {mistake.beat || '?'}
                    </span>
                  </div>
                  <div className="text-right">
                    {mistake.expected && mistake.actual && (
                      <div className="text-xs text-gray-500">
                        Expected: <span className="font-mono">{mistake.expected}</span>
                        {' '}→{' '}
                        Played: <span className="font-mono">{mistake.actual}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {mistakeTimestamps.length > 20 && (
                <div className="text-center text-gray-500 dark:text-gray-400 text-sm">
                  ... and {mistakeTimestamps.length - 20} more mistakes
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Improvement Suggestions */}
      <div className="mb-8 bg-blue-50 dark:bg-blue-900 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-blue-900 dark:text-blue-100 mb-4">
          💡 Improvement Suggestions
        </h3>
        <ul className="space-y-2 text-blue-800 dark:text-blue-200">
          {accuracy < 0.8 && (
            <li>• Focus on note accuracy - slow down the tempo if needed</li>
          )}
          {timingCategory === 'ahead' && (
            <li>• You're rushing - try practicing with a metronome at a slower tempo</li>
          )}
          {timingCategory === 'behind' && (
            <li>• You're dragging - work on keeping up with the metronome</li>
          )}
          {timingCategory === 'mixed' && (
            <li>• Focus on consistent timing - practice with a metronome regularly</li>
          )}
          {groupedMistakes.pitch && groupedMistakes.pitch.length > 5 && (
            <li>• Many pitch errors detected - review finger positions and chord shapes</li>
          )}
          {totalNotesPlayed < 10 && (
            <li>• Try playing longer passages to get more comprehensive feedback</li>
          )}
        </ul>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-4 justify-center">
        {onReplay && (
          <button
            onClick={onReplay}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            🔄 Replay Session
          </button>
        )}
        {onNewSession && (
          <button
            onClick={onNewSession}
            className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
          >
            🎵 New Session
          </button>
        )}
        {onViewHistory && (
          <button
            onClick={onViewHistory}
            className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
          >
            📊 View History
          </button>
        )}
      </div>
    </div>
  );
};

export default SessionSummary;