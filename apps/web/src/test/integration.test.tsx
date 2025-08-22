import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from './utils';
import App from '../App';
import { authService } from '../services/authService';

// Mock the auth service
vi.mock('../services/authService', () => ({
  authService: {
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
  },
}));

describe('Integration Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('should complete the full authentication flow', async () => {
    const user = userEvent.setup();
    const mockLogin = vi.mocked(authService.login);
    const mockLogout = vi.mocked(authService.logout);

    mockLogin.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: { id: '1', email: 'test@example.com' },
    });

    mockLogout.mockResolvedValue(undefined);

    render(<App />);

    // Should redirect to login when not authenticated
    await waitFor(() => {
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });

    // Fill in login form
    const emailInput = screen.getByPlaceholderText('Email address');
    const passwordInput = screen.getByPlaceholderText('Password');
    const loginButton = screen.getByRole('button', { name: /sign in/i });

    await user.type(emailInput, 'test@example.com');
    await user.type(passwordInput, 'password123');
    await user.click(loginButton);

    // Should redirect to dashboard after successful login
    await waitFor(() => {
      expect(screen.getByText('Welcome to sserafy!')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });

    // Should be able to logout
    const logoutButton = screen.getByRole('button', { name: /sign out/i });
    await user.click(logoutButton);

    await waitFor(() => {
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123',
    });
    expect(mockLogout).toHaveBeenCalled();
  });

  it('should navigate from login to register', async () => {
    const user = userEvent.setup();
    
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });

    // Click on the register link
    const registerLink = screen.getByText('create a new account');
    await user.click(registerLink);

    await waitFor(() => {
      expect(screen.getByText('Create your account')).toBeInTheDocument();
    });

    // Navigate back to login
    const loginLink = screen.getByText('sign in to your existing account');
    await user.click(loginLink);

    await waitFor(() => {
      expect(screen.getByText('Sign in to your account')).toBeInTheDocument();
    });
  });
});