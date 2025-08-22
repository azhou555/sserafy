# Audio Integration Setup Guide

This guide covers setting up Spotify and SoundCloud API integrations for enhanced practice session features.

## Overview

The enhanced practice session provides:
- **Spotify Integration**: Song suggestions, official recordings, track metadata
- **SoundCloud Integration**: Guitar covers, tutorials, user-generated content
- **Universal Tab Renderer**: Improved display for MusicXML, Guitar Pro, and AlphaTab files

## Environment Variables

Add these environment variables to your `.env` files:

### Frontend (.env in apps/web)

```bash
# Spotify Web API
VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id
VITE_SPOTIFY_CLIENT_SECRET=your_spotify_client_secret

# SoundCloud API  
VITE_SOUNDCLOUD_CLIENT_ID=your_soundcloud_client_id
```

### Backend (.env in apps/api)

No additional backend environment variables needed for audio integration.

## API Setup Instructions

### Spotify Web API Setup

1. **Create Spotify App**
   - Go to [Spotify Developer Dashboard](https://developer.spotify.com/dashboard)
   - Click "Create App"
   - Fill in app details:
     - App name: "sserafy Guitar Learning"
     - App description: "Guitar learning platform with song suggestions"
     - Website: Your domain
     - Redirect URI: `http://localhost:3000/auth/spotify/callback` (for development)

2. **Get Credentials**
   - Copy Client ID and Client Secret
   - Add to your `.env` file as shown above

3. **Configure App Settings**
   - Add production redirect URIs when deploying
   - Enable "Web API" access
   - No special scopes needed for basic search functionality

### SoundCloud API Setup

1. **Create SoundCloud App**
   - Go to [SoundCloud Developers](https://developers.soundcloud.com)
   - Click "Register a new application"
   - Fill in app details:
     - App name: "sserafy Guitar Learning"
     - Description: "Guitar learning platform"
     - Website: Your domain

2. **Get Client ID**
   - Copy the Client ID from your app dashboard
   - Add to your `.env` file as shown above

3. **Note on SoundCloud API**
   - SoundCloud deprecated public API registration for new apps
   - If you can't get API access, the app will gracefully fall back to manual search links
   - Consider alternative sources for guitar covers (YouTube API, etc.)

## Features Enabled

### With Spotify Integration
- **Song Suggestions**: Find official recordings matching your tabs
- **Audio Previews**: 30-second previews for practice reference
- **Metadata**: Tempo, key, time signature from Spotify's audio analysis
- **Recommendations**: Discover similar songs based on your practice history

### With SoundCloud Integration
- **Guitar Covers**: Find acoustic, electric, and fingerstyle covers
- **Tutorials**: Step-by-step guitar lessons for specific songs
- **Difficulty Levels**: Covers tagged by skill level (beginner/intermediate/advanced)
- **User Content**: Community-generated guitar performances

### Universal Tab Renderer
- **AlphaTab.js**: Professional guitar tab rendering with playback
- **OpenSheetMusicDisplay**: High-quality music notation rendering
- **Fallback Renderer**: Text-based tabs for maximum compatibility
- **Practice Features**: Cursor tracking, zoom controls, view modes

## Usage in Practice Sessions

### Enhanced Practice Session
```typescript
// Enable enhanced session with audio references
useEnhancedSession = true

// Features available:
// - Spotify song suggestions panel
// - SoundCloud guitar covers panel  
// - Integrated audio playback
// - Visual tab improvements
```

### API Service Usage
```typescript
// Spotify suggestions
const suggestions = await spotifyService.getSongSuggestions(
  "Wonderwall", 
  "Oasis", 
  "Rock"
)

// SoundCloud covers
const covers = await soundcloudService.findGuitarCovers(
  "Wonderwall",
  "Oasis",
  {
    includeAcoustic: true,
    includeTutorials: true,
    maxResults: 15
  }
)
```

## Fallback Behavior

### Without API Keys
- Spotify panel shows "Search manually in Spotify" link
- SoundCloud panel shows "Search manually in SoundCloud" link
- All other practice features continue to work normally

### API Failures
- Services gracefully degrade to manual search options
- Error states are logged but don't break the practice session
- Users can still access all core practice functionality

## Development Notes

### Testing API Integration
```bash
# Test Spotify connection
curl -X POST "https://accounts.spotify.com/api/token" \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "grant_type=client_credentials&client_id=YOUR_CLIENT_ID&client_secret=YOUR_CLIENT_SECRET"

# Test SoundCloud connection  
curl "https://api.soundcloud.com/tracks?q=test&client_id=YOUR_CLIENT_ID"
```

### Rate Limits
- **Spotify**: 100 requests per hour for Client Credentials flow
- **SoundCloud**: 15,000 requests per day (if API access available)
- Both services implement automatic retry with exponential backoff

### Security Considerations
- Client secrets are exposed in frontend code (standard for public APIs)
- Use environment variables to keep secrets out of version control
- Consider implementing backend proxy for production to hide secrets
- Monitor API usage to prevent quota exhaustion

## Deployment

### Production Environment Variables
```bash
# Vercel/Netlify deployment
VITE_SPOTIFY_CLIENT_ID=prod_spotify_client_id
VITE_SPOTIFY_CLIENT_SECRET=prod_spotify_client_secret
VITE_SOUNDCLOUD_CLIENT_ID=prod_soundcloud_client_id
```

### Backend Proxy (Optional)
For enhanced security, implement backend routes:
```typescript
// GET /api/spotify/search?q=query
// GET /api/soundcloud/covers?title=title&artist=artist
```

This keeps API secrets on the server side and provides additional caching/rate limiting.

## Troubleshooting

### Common Issues

**"Spotify credentials not configured"**
- Check environment variable names (must start with `VITE_`)
- Restart development server after adding env vars
- Verify Client ID and Secret are correct

**"SoundCloud API unavailable"**
- SoundCloud may have restricted API access
- App gracefully falls back to manual search links
- Consider YouTube API as alternative

**"Failed to load audio suggestions"**
- Check browser network tab for API errors
- Verify CORS settings for production domains
- Check API quotas haven't been exceeded

### Debug Mode
Enable debug logging:
```typescript
// In browser console
localStorage.setItem('debug', 'spotify,soundcloud')
```

This will log API requests and responses for troubleshooting.

## Future Enhancements

### Planned Features
- **YouTube Integration**: Guitar tutorials and covers
- **Apple Music Integration**: Additional song suggestions
- **Last.fm Integration**: Music discovery and scrobbling
- **User Playlists**: Save favorite practice tracks
- **Audio Sync**: Sync practice sessions with external audio

### Advanced Integration
- **Real-time Audio Analysis**: Match practice to reference tracks
- **Tempo Detection**: Auto-adjust BPM from reference audio
- **Key Detection**: Suggest capo positions and transpositions
- **Practice Recommendations**: AI-powered song suggestions based on skill level

The audio integration system is designed to be modular and extensible, allowing easy addition of new audio sources and features.