import passport from 'passport'
import { Strategy as GoogleStrategy, Profile } from 'passport-google-oauth20'
import { OAuthService, GoogleProfile } from '../services/oauthService.js'

// Configure Google OAuth strategy only if environment variables are provided
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile: Profile, done) => {
    try {
      const googleProfile: GoogleProfile = {
        id: profile.id,
        emails: (profile.emails as { value: string; verified?: boolean }[] || []).map(email => ({ value: email.value })),
        name: { 
          givenName: profile.name?.givenName, 
          familyName: profile.name?.familyName 
        }
      }
      const authResponse = await OAuthService.handleGoogleCallback(googleProfile)
      return done(null, authResponse)
    } catch (error) {
      return done(error, false)
    }
  }))
} else {
  console.warn('Google OAuth not configured - missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET')
}

// Serialize user for session (not used with JWT but required by passport)
passport.serializeUser((user, done) => {
  done(null, user)
})

passport.deserializeUser((user, done) => {
  done(null, user as any)
})

export default passport