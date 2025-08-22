import { create } from 'zustand';
import type { AuthState, User, AuthTokens } from '../types/auth';
import { tokenStorage } from '../utils/tokenStorage';
import { tokenRefreshManager } from '../utils/tokenRefresh';

interface AuthActions {
  setAuth: (user: User, tokens: AuthTokens) => void;
  clearAuth: () => void;
  setLoading: (loading: boolean) => void;
  setUser: (user: User) => void;
  initializeAuth: () => void;
  login: (authData: { user: User; accessToken: string; refreshToken: string }) => void;
  logout:() => void;
  handleOAuthCallback: () => Promise<void>;
}

export const useAuthStore = create<AuthState & AuthActions>((set) => ({
  user: null,
  tokens: null,
  isAuthenticated: false,
  isLoading: true,

  setAuth: (user: User, tokens: AuthTokens) => {
    tokenStorage.saveTokens(tokens);
    set({
      user,
      tokens,
      isAuthenticated: true,
      isLoading: false,
    });
    // Start automatic token refresh
    tokenRefreshManager.start();
  },

  clearAuth: () => {
    tokenStorage.clearTokens();
    tokenRefreshManager.stop(); // Stop token refresh when clearing auth
    set({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  setLoading: (isLoading: boolean) => {
    set({ isLoading });
  },

  setUser: (user: User) => {
    set({ user });
  },

  initializeAuth: () => {
    const tokens = tokenStorage.getTokens();
    if (tokens) {
      set({
        tokens,
        isAuthenticated: true,
        isLoading: false,
      });
      // Start automatic token refresh if we have tokens
      tokenRefreshManager.start();
    } else {
      set({
        isLoading: false,
      });
    }
  },

  login: (authData: { user: User; accessToken: string; refreshToken: string }) => {
    const tokens = {
      accessToken: authData.accessToken,
      refreshToken: authData.refreshToken,
    };
    tokenStorage.saveTokens(tokens);
    set({
      user: authData.user,
      tokens,
      isAuthenticated: true,
      isLoading: false,
    });
    // Start automatic token refresh
    tokenRefreshManager.start();
  },
  logout: () => {
    tokenStorage.clearTokens();
    tokenRefreshManager.stop(); // Stop token refresh on logout
    set({
      user: null,
      tokens: null,
      isAuthenticated: false,
      isLoading: false,
    });
  },

  handleOAuthCallback: async () => {
    const urlParams = new URLSearchParams(window.location.search);
    const accessToken = urlParams.get('token');
    const refreshToken = urlParams.get('refreshToken');
    const error = urlParams.get('error');

    if (error) {
      console.error('OAuth error:', error);
      set({ isLoading: false });
      return;
    }

    if (accessToken && refreshToken) {
      const tokens = { accessToken, refreshToken };
      tokenStorage.saveTokens(tokens);
      
      // Decode user info from JWT token (basic implementation)
      try {
        const payload = JSON.parse(atob(accessToken.split('.')[1]));
        const user: User = {
          id: payload.userId,
          email: payload.email,
          firstName: payload.firstName || '',
          lastName: payload.lastName || '',
        };
        
        set({
          user,
          tokens,
          isAuthenticated: true,
          isLoading: false,
        });

        // Start automatic token refresh
        tokenRefreshManager.start();

        // Clean up URL parameters
        const url = new URL(window.location.href);
        url.searchParams.delete('token');
        url.searchParams.delete('refreshToken');
        window.history.replaceState({}, '', url.toString());
      } catch (err) {
        console.error('Failed to decode token:', err);
        set({ isLoading: false });
      }
    }
  },
}));