import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authService } from '../services/authService';
import { useAuthStore } from '../stores/authStore';
import type {
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  ApiError,
} from '../types/auth';

export const useLogin = () => {
  const { setAuth, setLoading } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation<AuthResponse, ApiError, LoginRequest>({
    mutationFn: (data: LoginRequest) => authService.login(data),
    onMutate: () => {
      setLoading(true);
    },
    onSuccess: (response) => {
      setAuth(response.user, {
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    onError: () => {
      setLoading(false);
    },
  });
};

export const useRegister = () => {
  const { setAuth, setLoading } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation<AuthResponse, ApiError, RegisterRequest>({
    mutationFn: (data: RegisterRequest) => authService.register(data),
    onMutate: () => {
      setLoading(true);
    },
    onSuccess: (response) => {
      setAuth(response.user, {
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      queryClient.invalidateQueries({ queryKey: ['auth'] });
    },
    onError: () => {
      setLoading(false);
    },
  });
};

export const useRefresh = () => {
  const { tokens, user, clearAuth } = useAuthStore();

  return useMutation<{ accessToken: string; refreshToken: string }, ApiError, void>({
    mutationFn: async () => {
      if (!tokens?.refreshToken) {
        throw new Error('No refresh token available');
      }
      return authService.refresh(tokens.refreshToken);
    },
    onSuccess: (response) => {
      if (user) {
        // Update tokens in store without changing user data
        useAuthStore.setState({
          tokens: {
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
          }
        });
      }
    },
    onError: () => {
      clearAuth();
    },
  });
};

export const useLogout = () => {
  const { tokens, clearAuth } = useAuthStore();
  const queryClient = useQueryClient();

  return useMutation<void, ApiError, void>({
    mutationFn: async () => {
      if (tokens?.refreshToken) {
        await authService.logout(tokens.refreshToken);
      }
    },
    onSettled: () => {
      clearAuth();
      queryClient.clear();
    },
  });
};

// Hook to automatically handle token refresh on API errors
export const useAutoRefresh = () => {
  const refreshMutation = useRefresh();
  const { tokens, isAuthenticated } = useAuthStore();

  const refreshIfNeeded = async (error: ApiError) => {
    if (error.status === 401 && isAuthenticated && tokens?.refreshToken) {
      try {
        await refreshMutation.mutateAsync();
        return true; // Token refreshed successfully
      } catch {
        return false; // Refresh failed
      }
    }
    return false;
  };

  return { refreshIfNeeded };
};