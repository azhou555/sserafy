import { tokenStorage } from './tokenStorage';
import { authService } from '../services/authService';

const REFRESH_INTERVAL = 25 * 60 * 1000; // 25 minutes in milliseconds
const TOKEN_CHECK_INTERVAL = 60 * 1000; // Check every minute

class TokenRefreshManager {
  private refreshInterval: NodeJS.Timeout | null = null;
  private checkInterval: NodeJS.Timeout | null = null;
  private isRefreshing = false;

  /**
   * Start the automatic token refresh mechanism
   */
  start(): void {
    this.stop(); // Clear any existing intervals

    // Set up the main refresh interval (every 25 minutes)
    this.refreshInterval = setInterval(() => {
      this.refreshTokenIfNeeded();
    }, REFRESH_INTERVAL);

    // Set up a check interval to handle edge cases
    this.checkInterval = setInterval(() => {
      this.checkTokenExpiry();
    }, TOKEN_CHECK_INTERVAL);

    console.log('🔄 Token refresh manager started - refreshing every 25 minutes');
  }

  /**
   * Stop the automatic token refresh mechanism
   */
  stop(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
    }
    console.log('🛑 Token refresh manager stopped');
  }

  /**
   * Check if token is close to expiry and refresh if needed
   */
  private checkTokenExpiry(): void {
    const accessToken = tokenStorage.getAccessToken();
    if (!accessToken) {
      return;
    }

    try {
      // Decode the JWT payload to check expiry
      const payload = JSON.parse(atob(accessToken.split('.')[1]));
      const currentTime = Date.now() / 1000; // Current time in seconds
      const tokenExp = payload.exp;

      // If token expires in the next 5 minutes, refresh it
      const timeUntilExpiry = tokenExp - currentTime;
      const fiveMinutesInSeconds = 5 * 60;

      if (timeUntilExpiry <= fiveMinutesInSeconds) {
        console.log('🟡 Token expiring soon, triggering refresh');
        this.refreshTokenIfNeeded();
      }
    } catch (error) {
      console.error('Failed to decode access token for expiry check:', error);
    }
  }

  /**
   * Refresh the access token using the refresh token
   */
  private async refreshTokenIfNeeded(): Promise<void> {
    if (this.isRefreshing) {
      return; // Already refreshing
    }

    const refreshToken = tokenStorage.getRefreshToken();
    if (!refreshToken) {
      console.log('❌ No refresh token available, stopping refresh manager');
      this.stop();
      return;
    }

    this.isRefreshing = true;

    try {
      console.log('🔄 Refreshing access token...');
      const response = await authService.refresh(refreshToken);
      
      // Update stored tokens
      tokenStorage.saveTokens({
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });

      // Update auth store if needed
      const authStore = await import('../stores/authStore');
      const currentTokens = authStore.useAuthStore.getState().tokens;
      
      if (currentTokens) {
        authStore.useAuthStore.setState({
          tokens: {
            accessToken: response.accessToken,
            refreshToken: response.refreshToken,
          }
        });
      }

      console.log('✅ Token refreshed successfully');
    } catch (error) {
      console.error('❌ Token refresh failed:', error);
      
      // Clear tokens and stop refresh manager
      tokenStorage.clearTokens();
      this.stop();
      
      // Clear auth store
      const authStore = await import('../stores/authStore');
      authStore.useAuthStore.getState().clearAuth();
      
      // Redirect to login if we're not already there
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Manually trigger a token refresh
   */
  async manualRefresh(): Promise<void> {
    await this.refreshTokenIfNeeded();
  }

  /**
   * Check if the refresh manager is currently active
   */
  isActive(): boolean {
    return this.refreshInterval !== null;
  }
}

export const tokenRefreshManager = new TokenRefreshManager();