import { test, expect } from '@playwright/test';

// Mock data for testing
const mockUser = {
  email: 'test@example.com',
  password: 'TestPassword123',
  firstName: 'Test',
  lastName: 'User'
};

const mockTabData = {
  title: 'Smoke on the Water',
  artist: 'Deep Purple',
  difficulty: 2
};

test.describe('Performance Feedback E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Setup: Login as paid user
    await page.goto('/login');
    await page.fill('[data-testid="email-input"]', mockUser.email);
    await page.fill('[data-testid="password-input"]', mockUser.password);
    await page.click('[data-testid="login-button"]');
    
    // Wait for login to complete
    await page.waitForURL('/dashboard');
  });

  test('should display performance feedback during practice session', async ({ page }) => {
    // Navigate to practice page
    await page.goto('/practice');
    
    // Select a tab/song to practice
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', mockTabData.title);
    await page.click(`[data-testid="tab-result"]:has-text("${mockTabData.title}")`);
    
    // Start practice session
    await page.click('[data-testid="start-practice"]');
    
    // Enable audio recording (mock)
    await page.click('[data-testid="enable-microphone"]');
    
    // Check that feedback UI is present
    await expect(page.locator('[data-testid="real-time-feedback"]')).toBeVisible();
    await expect(page.locator('[data-testid="accuracy-indicator"]')).toBeVisible();
    await expect(page.locator('[data-testid="timing-indicator"]')).toBeVisible();
    
    // Simulate some practice time
    await page.waitForTimeout(5000);
    
    // Check that performance data is being updated
    const accuracyElement = page.locator('[data-testid="accuracy-percentage"]');
    await expect(accuracyElement).toContainText('%');
    
    // End session
    await page.click('[data-testid="stop-practice"]');
  });

  test('should show mistake overlays on tablature', async ({ page, context }) => {
    // Grant microphone permissions
    await context.grantPermissions(['microphone']);
    
    await page.goto('/practice');
    
    // Setup practice session
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', 'simple practice');
    await page.click('[data-testid="tab-result"]:first-child');
    
    await page.click('[data-testid="start-practice"]');
    await page.click('[data-testid="enable-microphone"]');
    
    // Wait for audio processing to initialize
    await page.waitForSelector('[data-testid="audio-ready"]');
    
    // Simulate playing (this would be real audio in actual usage)
    // For E2E, we'll mock the mistake detection
    await page.evaluate(() => {
      // Simulate mistake events being generated
      window.postMessage({
        type: 'mock-mistake',
        data: {
          timestamp: Date.now(),
          type: 'pitch',
          expected: 'E4',
          actual: 'F4',
          measure: 1,
          beat: 2
        }
      }, '*');
    });
    
    // Check that mistake overlay appears
    await expect(page.locator('[data-testid="mistake-overlay"]')).toBeVisible();
    await expect(page.locator('[data-testid="mistake-indicator"]')).toHaveCount(1);
    
    // Check mistake details
    const mistakeIndicator = page.locator('[data-testid="mistake-indicator"]').first();
    await mistakeIndicator.hover();
    
    await expect(page.locator('[data-testid="mistake-tooltip"]')).toContainText('Expected E4');
    await expect(page.locator('[data-testid="mistake-tooltip"]')).toContainText('played F4');
  });

  test('should complete practice session and show summary', async ({ page, context }) => {
    await context.grantPermissions(['microphone']);
    
    await page.goto('/practice');
    
    // Start a practice session
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', 'beginner song');
    await page.click('[data-testid="tab-result"]:first-child');
    
    await page.click('[data-testid="start-practice"]');
    await page.click('[data-testid="enable-microphone"]');
    
    // Simulate a practice session with mixed performance
    await page.evaluate(() => {
      // Mock session data
      const sessionData = {
        tabTitle: 'Beginner Song',
        tabArtist: 'Test Artist',
        accuracy: 0.85,
        timingCategory: 'on-time',
        avgTimingOffset: 15,
        totalNotesPlayed: 50,
        correctNotes: 42,
        incorrectNotes: 6,
        missedNotes: 2,
        sessionDuration: 120,
        practiceMode: 'metronome',
        bpm: 80,
        mistakeTimestamps: [
          {
            timestamp: Date.now() - 60000,
            type: 'pitch',
            expected: 'G3',
            actual: 'A3',
            measure: 2,
            beat: 1
          }
        ]
      };
      
      // Simulate session completion
      window.dispatchEvent(new CustomEvent('sessionComplete', { detail: sessionData }));
    });
    
    // End session
    await page.click('[data-testid="stop-practice"]');
    
    // Session summary should appear
    await expect(page.locator('[data-testid="session-summary"]')).toBeVisible();
    
    // Check summary content
    await expect(page.locator('[data-testid="session-title"]')).toContainText('Session Complete!');
    await expect(page.locator('[data-testid="accuracy-grade"]')).toBeVisible();
    await expect(page.locator('[data-testid="accuracy-percentage"]')).toContainText('85%');
    
    // Check performance metrics
    await expect(page.locator('[data-testid="total-notes"]')).toContainText('50');
    await expect(page.locator('[data-testid="correct-notes"]')).toContainText('42');
    await expect(page.locator('[data-testid="incorrect-notes"]')).toContainText('6');
    
    // Check timing analysis
    await expect(page.locator('[data-testid="timing-category"]')).toContainText('ON-TIME');
    
    // Check improvement suggestions
    await expect(page.locator('[data-testid="improvement-suggestions"]')).toBeVisible();
    
    // Test action buttons
    await expect(page.locator('[data-testid="replay-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="new-session-button"]')).toBeVisible();
    await expect(page.locator('[data-testid="view-history-button"]')).toBeVisible();
  });

  test('should navigate to and display session history', async ({ page }) => {
    // First, create some session history
    await page.goto('/practice');
    
    // Complete a quick session
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', 'test song');
    await page.click('[data-testid="tab-result"]:first-child');
    
    await page.click('[data-testid="start-practice"]');
    await page.waitForTimeout(2000);
    await page.click('[data-testid="stop-practice"]');
    
    // Navigate to history page
    await page.click('[data-testid="view-history-button"]');
    await page.waitForURL('**/history');
    
    // Check history page elements
    await expect(page.locator('[data-testid="history-title"]')).toContainText('Practice History');
    await expect(page.locator('[data-testid="session-stats"]')).toBeVisible();
    
    // Check summary statistics
    await expect(page.locator('[data-testid="total-sessions-stat"]')).toBeVisible();
    await expect(page.locator('[data-testid="average-accuracy-stat"]')).toBeVisible();
    await expect(page.locator('[data-testid="practice-time-stat"]')).toBeVisible();
    await expect(page.locator('[data-testid="progress-trend-stat"]')).toBeVisible();
    
    // Check session list
    await expect(page.locator('[data-testid="session-list"]')).toBeVisible();
    await expect(page.locator('[data-testid="session-item"]')).toHaveCount.toBeGreaterThan(0);
    
    // Test filtering
    await page.selectOption('[data-testid="practice-mode-filter"]', 'metronome');
    await page.waitForTimeout(1000);
    
    // Test sorting
    await page.selectOption('[data-testid="sort-by-select"]', 'accuracy');
    await page.selectOption('[data-testid="sort-order-select"]', 'desc');
    
    // Test pagination
    if (await page.locator('[data-testid="next-page-button"]').isVisible()) {
      await page.click('[data-testid="next-page-button"]');
      await expect(page.locator('[data-testid="current-page"]')).toContainText('2');
    }
  });

  test('should handle session deletion', async ({ page }) => {
    await page.goto('/history');
    
    // Wait for sessions to load
    await page.waitForSelector('[data-testid="session-item"]');
    
    // Get initial count
    const initialCount = await page.locator('[data-testid="session-item"]').count();
    
    if (initialCount > 0) {
      // Click delete button on first session
      await page.click('[data-testid="session-item"]:first-child [data-testid="delete-session"]');
      
      // Confirm deletion
      await page.click('[data-testid="confirm-delete"]');
      
      // Wait for deletion to complete
      await page.waitForTimeout(1000);
      
      // Check that count decreased
      const newCount = await page.locator('[data-testid="session-item"]').count();
      expect(newCount).toBe(initialCount - 1);
    }
  });

  test('should show error states appropriately', async ({ page }) => {
    await page.goto('/practice');
    
    // Test microphone permission denied
    await page.route('**/api/sessions', route => {
      route.fulfill({
        status: 403,
        json: { error: 'Microphone access denied' }
      });
    });
    
    await page.click('[data-testid="enable-microphone"]');
    
    await expect(page.locator('[data-testid="microphone-error"]')).toBeVisible();
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Microphone access denied');
    
    // Test network error during session save
    await page.route('**/api/sessions', route => {
      route.fulfill({
        status: 500,
        json: { error: 'Server error' }
      });
    });
    
    // Try to complete a session
    await page.goto('/practice');
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', 'test');
    await page.click('[data-testid="tab-result"]:first-child');
    await page.click('[data-testid="start-practice"]');
    await page.waitForTimeout(1000);
    await page.click('[data-testid="stop-practice"]');
    
    // Should show save error
    await expect(page.locator('[data-testid="save-error"]')).toBeVisible();
  });

  test('should respect user preferences', async ({ page }) => {
    // Set user preferences first
    await page.goto('/settings');
    await page.selectOption('[data-testid="notation-preference"]', 'tabs-only');
    await page.check('[data-testid="metronome-enabled"]');
    await page.fill('[data-testid="default-bpm"]', '100');
    await page.click('[data-testid="save-preferences"]');
    
    // Go to practice
    await page.goto('/practice');
    await page.click('[data-testid="tab-search"]');
    await page.fill('[data-testid="search-input"]', 'test');
    await page.click('[data-testid="tab-result"]:first-child');
    
    // Check that preferences are applied
    await expect(page.locator('[data-testid="notation-display"]')).toHaveAttribute('data-mode', 'tabs-only');
    await expect(page.locator('[data-testid="metronome-toggle"]')).toBeChecked();
    await expect(page.locator('[data-testid="bpm-input"]')).toHaveValue('100');
  });

  test('should work offline with cached data', async ({ page, context }) => {
    await page.goto('/history');
    
    // Wait for initial data load
    await page.waitForSelector('[data-testid="session-list"]');
    
    // Go offline
    await context.setOffline(true);
    
    // Refresh page
    await page.reload();
    
    // Should still show cached session data
    await expect(page.locator('[data-testid="session-list"]')).toBeVisible();
    
    // Should show offline indicator
    await expect(page.locator('[data-testid="offline-indicator"]')).toBeVisible();
    
    // Try to create new session (should fail gracefully)
    await page.goto('/practice');
    await expect(page.locator('[data-testid="offline-warning"]')).toBeVisible();
  });
});

test.describe('Performance Analytics', () => {
  test('should track improvement over time', async ({ page }) => {
    await page.goto('/history');
    
    // Check if analytics section exists
    await expect(page.locator('[data-testid="progress-chart"]')).toBeVisible();
    
    // Test different time ranges
    await page.click('[data-testid="time-range-week"]');
    await page.waitForTimeout(1000);
    
    await page.click('[data-testid="time-range-month"]');
    await page.waitForTimeout(1000);
    
    // Check accuracy trend
    await expect(page.locator('[data-testid="accuracy-trend"]')).toBeVisible();
    
    // Check practice time tracking
    await expect(page.locator('[data-testid="practice-time-chart"]')).toBeVisible();
  });

  test('should show detailed tab analytics', async ({ page }) => {
    await page.goto('/history');
    
    // Click on analytics for a specific tab
    await page.click('[data-testid="session-item"]:first-child [data-testid="view-analytics"]');
    
    // Should show tab-specific analytics
    await expect(page.locator('[data-testid="tab-analytics-modal"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-session-count"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-best-accuracy"]')).toBeVisible();
    await expect(page.locator('[data-testid="tab-improvement-trend"]')).toBeVisible();
    
    // Should show session history for this tab
    await expect(page.locator('[data-testid="tab-session-list"]')).toBeVisible();
  });
});

test.describe('Accessibility', () => {
  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/practice');
    
    // Test tab navigation
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toBeVisible();
    
    // Test space/enter activation
    await page.keyboard.press('Space');
    
    // Continue tabbing through interface
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  });

  test('should have proper ARIA labels', async ({ page }) => {
    await page.goto('/history');
    
    // Check for ARIA labels on key elements
    await expect(page.locator('[data-testid="session-list"]')).toHaveAttribute('aria-label');
    await expect(page.locator('[data-testid="accuracy-stat"]')).toHaveAttribute('aria-label');
    await expect(page.locator('[data-testid="delete-session"]')).toHaveAttribute('aria-label');
  });
});