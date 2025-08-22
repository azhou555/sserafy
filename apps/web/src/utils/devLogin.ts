// Development utility to automatically login with dev account
export const performDevLogin = async () => {
  if (process.env.NODE_ENV !== 'development') {
    console.warn('Dev login only available in development mode');
    return null;
  }

  try {
    const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:3001';
    
    console.log('🔧 Performing dev login...');
    
    const response = await fetch(`${API_BASE_URL}/auth/dev-bypass`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Dev login failed:', response.status, error);
      return null;
    }

    const result = await response.json();
    console.log('✅ Dev login successful:', result);
    
    return result.data;
  } catch (error) {
    console.error('Dev login error:', error);
    return null;
  }
};