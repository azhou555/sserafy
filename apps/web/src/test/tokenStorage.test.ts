import { describe, it, expect, beforeEach } from 'vitest';
import { tokenStorage } from '../utils/tokenStorage';
import type { AuthTokens } from '../types/auth';

describe('Token Storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('saveTokens', () => {
    it('should save tokens to localStorage', () => {
      const tokens: AuthTokens = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      };

      tokenStorage.saveTokens(tokens);

      expect(localStorage.setItem).toHaveBeenCalledWith('sserafy-access-token', 'access-token');
      expect(localStorage.setItem).toHaveBeenCalledWith('sserafy-refresh-token', 'refresh-token');
    });
  });

  describe('getTokens', () => {
    it('should return tokens when both exist in localStorage', () => {
      localStorage.setItem('sserafy-access-token', 'access-token');
      localStorage.setItem('sserafy-refresh-token', 'refresh-token');

      const tokens = tokenStorage.getTokens();

      expect(tokens).toEqual({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
      });
    });

    it('should return null when access token is missing', () => {
      localStorage.setItem('sserafy-refresh-token', 'refresh-token');

      const tokens = tokenStorage.getTokens();

      expect(tokens).toBeNull();
    });

    it('should return null when refresh token is missing', () => {
      localStorage.setItem('sserafy-access-token', 'access-token');

      const tokens = tokenStorage.getTokens();

      expect(tokens).toBeNull();
    });

    it('should return null when no tokens exist', () => {
      const tokens = tokenStorage.getTokens();

      expect(tokens).toBeNull();
    });
  });

  describe('clearTokens', () => {
    it('should remove both tokens from localStorage', () => {
      localStorage.setItem('sserafy-access-token', 'access-token');
      localStorage.setItem('sserafy-refresh-token', 'refresh-token');

      tokenStorage.clearTokens();

      expect(localStorage.removeItem).toHaveBeenCalledWith('sserafy-access-token');
      expect(localStorage.removeItem).toHaveBeenCalledWith('sserafy-refresh-token');
    });
  });

  describe('getAccessToken', () => {
    it('should return access token from localStorage', () => {
      localStorage.setItem('sserafy-access-token', 'access-token');

      const token = tokenStorage.getAccessToken();

      expect(token).toBe('access-token');
    });

    it('should return null when access token does not exist', () => {
      const token = tokenStorage.getAccessToken();

      expect(token).toBeNull();
    });
  });

  describe('getRefreshToken', () => {
    it('should return refresh token from localStorage', () => {
      localStorage.setItem('sserafy-refresh-token', 'refresh-token');

      const token = tokenStorage.getRefreshToken();

      expect(token).toBe('refresh-token');
    });

    it('should return null when refresh token does not exist', () => {
      const token = tokenStorage.getRefreshToken();

      expect(token).toBeNull();
    });
  });
});