import { MistakeEvent } from './audioProcessingService';

export interface PlaybackSessionData {
  id?: string;
  fileId?: string;
  externalTabId?: string;
  provider?: string;
  tabTitle: string;
  tabArtist: string;
  accuracy: number;
  timingCategory: 'ahead' | 'behind' | 'on-time' | 'mixed';
  avgTimingOffset: number;
  totalNotesPlayed: number;
  correctNotes: number;
  incorrectNotes: number;
  missedNotes: number;
  mistakeTimestamps: MistakeEvent[];
  sessionDuration: number;
  bpm?: number;
  practiceMode: 'free-play' | 'metronome' | 'backing-track';
  difficulty?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SessionSummary {
  totalSessions: number;
  avgAccuracy: number;
  totalPracticeTime: number;
  improvementTrend: 'improving' | 'declining' | 'stable';
  favoriteMode: string;
  recentSessions: PlaybackSessionData[];
}

export interface SessionsQuery {
  page?: number;
  limit?: number;
  fileId?: string;
  provider?: string;
  practiceMode?: 'free-play' | 'metronome' | 'backing-track';
  minAccuracy?: number;
  sortBy?: 'createdAt' | 'accuracy' | 'sessionDuration';
  sortOrder?: 'asc' | 'desc';
}

export interface PaginatedSessions {
  data: PlaybackSessionData[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface TabAnalytics {
  sessionCount: number;
  avgAccuracy: number;
  bestAccuracy: number;
  totalPracticeTime: number;
  improvementTrend: 'improving' | 'declining' | 'stable';
  sessions: PlaybackSessionData[];
}

class SessionApiService {
  private baseUrl = '/api/sessions';

  async createSession(sessionData: Omit<PlaybackSessionData, 'id' | 'createdAt' | 'updatedAt'>): Promise<PlaybackSessionData> {
    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(sessionData)
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to create session');
    }

    const result = await response.json();
    return result.data;
  }

  async getSession(sessionId: string): Promise<PlaybackSessionData> {
    const response = await fetch(`${this.baseUrl}/${sessionId}`, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Session not found');
      }
      const error = await response.json();
      throw new Error(error.error || 'Failed to retrieve session');
    }

    const result = await response.json();
    return result.data;
  }

  async getUserSessions(query: SessionsQuery = {}): Promise<PaginatedSessions> {
    const params = new URLSearchParams();
    
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined) {
        params.append(key, value.toString());
      }
    });

    const url = `${this.baseUrl}?${params.toString()}`;
    const response = await fetch(url, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication required. Please log in to view session history.');
      }
      if (response.status === 403) {
        throw new Error('Access denied. A paid subscription may be required to access session history.');
      }
      
      try {
        const error = await response.json();
        throw new Error(error.error || 'Failed to retrieve sessions');
      } catch (parseError) {
        throw new Error(`Failed to retrieve sessions (HTTP ${response.status})`);
      }
    }

    try {
      const result = await response.json();
      return {
        data: result.data,
        pagination: result.pagination
      };
    } catch (parseError) {
      throw new Error('Invalid response format from server');
    }
  }

  async getSessionStats(): Promise<SessionSummary> {
    const response = await fetch(`${this.baseUrl}/stats`, {
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Authentication required. Please log in to view session statistics.');
      }
      if (response.status === 403) {
        throw new Error('Access denied. A paid subscription may be required to access session statistics.');
      }
      
      try {
        const error = await response.json();
        throw new Error(error.error || 'Failed to retrieve session statistics');
      } catch (parseError) {
        throw new Error(`Failed to retrieve session statistics (HTTP ${response.status})`);
      }
    }

    try {
      const result = await response.json();
      return result.data;
    } catch (parseError) {
      throw new Error('Invalid response format from server');
    }
  }

  async getTabAnalytics(params: { fileId?: string; externalTabId?: string; provider?: string }): Promise<TabAnalytics> {
    const searchParams = new URLSearchParams();
    
    if (params.fileId) {
      searchParams.append('fileId', params.fileId);
    }
    if (params.externalTabId) {
      searchParams.append('externalTabId', params.externalTabId);
    }
    if (params.provider) {
      searchParams.append('provider', params.provider);
    }

    const response = await fetch(`${this.baseUrl}/analytics?${searchParams.toString()}`, {
      credentials: 'include'
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Failed to retrieve tab analytics');
    }

    const result = await response.json();
    return result.data;
  }

  async deleteSession(sessionId: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/${sessionId}`, {
      method: 'DELETE',
      credentials: 'include'
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Session not found');
      }
      const error = await response.json();
      throw new Error(error.error || 'Failed to delete session');
    }
  }
}

export const sessionService = new SessionApiService();