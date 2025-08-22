import type {
  LoginRequest,
  RegisterRequest,
  // RefreshRequest,
  AuthResponse,
  ApiError,
} from '../types/auth';
import { tokenStorage } from '../utils/tokenStorage';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://localhost:3001';

class AuthService {
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (token: string) => void;
    reject: (error: ApiError) => void;
  }> = [];
  private async fetchApi<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({
        message: 'Network error',
      }));
      throw {
        message: errorData.message || 'An error occurred',
        status: response.status,
      } as ApiError;
    }

    return response.json();
  }

  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await this.fetchApi<{ data: AuthResponse }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return response.data;
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await this.fetchApi<{ data: AuthResponse }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return response.data;
  }

  async refresh(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await this.fetchApi<{ data: { accessToken: string; refreshToken: string } }>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
    return response.data;
  }

  async logout(refreshToken: string): Promise<void> {
    await this.fetchApi<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    });
  }

  private processQueue(error: ApiError | null, token: string | null = null) {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error);
      } else if (token) {
        resolve(token);
      }
    });
    
    this.failedQueue = [];
  }

  async fetchWithAuth<T>(
    endpoint: string,
    accessToken?: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = accessToken || tokenStorage.getAccessToken();
    
    try {
      return await this.fetchApi<T>(endpoint, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          ...options.headers,
        },
      });
    } catch (error) {
      const apiError = error as ApiError;
      
      // If it's a 401 error and we have a refresh token, try to refresh
      if (apiError.status === 401) {
        const refreshToken = tokenStorage.getRefreshToken();
        
        if (refreshToken && !this.isRefreshing) {
          this.isRefreshing = true;
          
          try {
            const response = await this.refresh(refreshToken);
            tokenStorage.saveTokens({
              accessToken: response.accessToken,
              refreshToken: response.refreshToken,
            });
            
            this.processQueue(null, response.accessToken);
            this.isRefreshing = false;
            
            // Retry the original request with the new token
            return this.fetchApi<T>(endpoint, {
              ...options,
              headers: {
                Authorization: `Bearer ${response.accessToken}`,
                ...options.headers,
              },
            });
          } catch (refreshError) {
            this.processQueue(refreshError as ApiError);
            this.isRefreshing = false;
            tokenStorage.clearTokens();
            throw refreshError;
          }
        } else if (this.isRefreshing) {
          // If already refreshing, queue this request
          return new Promise((resolve, reject) => {
            this.failedQueue.push({
              resolve: (newToken: string) => {
                this.fetchApi<T>(endpoint, {
                  ...options,
                  headers: {
                    Authorization: `Bearer ${newToken}`,
                    ...options.headers,
                  },
                }).then(resolve).catch(reject);
              },
              reject,
            });
          });
        }
      }
      
      throw error;
    }
  }
}

export const authService = new AuthService();

/**
 * Get authorization headers for API requests
 */
export function getAuthHeaders(): Record<string, string> {
  const token = tokenStorage.getAccessToken();
  if (!token) {
    return {};
  }
  
  return {
    'Authorization': `Bearer ${token}`,
  };
}