import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authService } from '../services/authService';
import type { LoginRequest, RegisterRequest } from '../types/auth';

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe('AuthService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('login', () => {
    it('should make a POST request to /auth/login', async () => {
      const loginData: LoginRequest = {
        email: 'test@example.com',
        password: 'password123',
      };

      const mockResponse = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: { id: '1', email: 'test@example.com' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await authService.login(loginData);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3001/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(loginData),
      });

      expect(result).toEqual(mockResponse);
    });

    it('should throw an error for failed login', async () => {
      const loginData: LoginRequest = {
        email: 'test@example.com',
        password: 'wrongpassword',
      };

      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ message: 'Invalid credentials' }),
      });

      await expect(authService.login(loginData)).rejects.toEqual({
        message: 'Invalid credentials',
        status: 401,
      });
    });
  });

  describe('register', () => {
    it('should make a POST request to /auth/register', async () => {
      const registerData: RegisterRequest = {
        email: 'test@example.com',
        password: 'password123',
      };

      const mockResponse = {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        user: { id: '1', email: 'test@example.com' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await authService.register(registerData);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3001/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registerData),
      });

      expect(result).toEqual(mockResponse);
    });
  });

  describe('refresh', () => {
    it('should make a POST request to /auth/refresh', async () => {
      const refreshToken = 'refresh-token';

      const mockResponse = {
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token',
        user: { id: '1', email: 'test@example.com' },
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockResponse,
      });

      const result = await authService.refresh(refreshToken);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3001/auth/refresh', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      expect(result).toEqual(mockResponse);
    });
  });

  describe('logout', () => {
    it('should make a POST request to /auth/logout', async () => {
      const refreshToken = 'refresh-token';

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      await authService.logout(refreshToken);

      expect(mockFetch).toHaveBeenCalledWith('http://localhost:3001/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });
    });
  });
});