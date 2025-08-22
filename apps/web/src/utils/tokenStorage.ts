import type { AuthTokens } from '../types/auth';

const ACCESS_TOKEN_KEY = 'sserafy-access-token';
const REFRESH_TOKEN_KEY = 'sserafy-refresh-token';

export const tokenStorage = {
  saveTokens(tokens: AuthTokens): void {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  },

  getTokens(): AuthTokens | null {
    const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

    if (!accessToken || !refreshToken) {
      return null;
    }

    return { accessToken, refreshToken };
  },

  clearTokens(): void {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  getAccessToken(): string | null {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  },
};

export const getAuthHeader = (): Record<string, string> => {
  const accessToken = tokenStorage.getAccessToken();
  if (!accessToken) {
    return {};
  }
  return {
    'Authorization': `Bearer ${accessToken}`
  };
};