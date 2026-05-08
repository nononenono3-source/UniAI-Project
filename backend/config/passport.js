const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const MicrosoftStrategy = require('passport-microsoft').Strategy;
const User = require('../models/User');
require('dotenv').config();

// -------------------- SESSION SERIALIZATION -------------------- //
// Serialize user ID into the session cookie
passport.serializeUser((user, done) => {
  done(null, user.id);
});

// Deserialize user from ID in session cookie
passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).lean();
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// -------------------- GOOGLE STRATEGY -------------------- //
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:3000/auth/google/callback',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        const name = profile.displayName || 'Unnamed User';
        const picture = profile.photos?.[0]?.value || null;

        if (!email) return done(null, false);

        let user = await User.findOne({ email });

        if (!user) {
          user = await User.create({
            provider: 'google',
            providerId: profile.id,
            name,
            email,
            picture,
          });
        }

        return done(null, user);
      } catch (err) {
        return done(err, null);
      }
    }
  )
);

// -------------------- MICROSOFT STRATEGY -------------------- //
passport.use(
  new MicrosoftStrategy(
    {
      clientID: process.env.MICROSOFT_CLIENT_ID,
      clientSecret: process.env.MICROSOFT_CLIENT_SECRET,
      callbackURL: process.env.MICROSOFT_REDIRECT_URI || `${process.env.BASE_URL || 'http://localhost:3000'}/auth/microsoft/callback`,
      scope: ['openid', 'profile', 'email', 'User.Read'],
      prompt: 'consent',
      tenant: process.env.MICROSOFT_TENANT_ID || 'common',
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        console.log('🔎 Microsoft Profile:', profile);

        // Fallback chain for email/id to prevent null crashes
        const email = profile.emails?.[0]?.value || profile.id || profile.displayName;
        const name = profile.displayName || 'Microsoft User';
        const picture = profile.photos?.[0]?.value || null;

        if (!email) return done(null, false, { message: 'No email or ID returned from Microsoft' });

        let user = await User.findOne({ email });

        if (!user) {
          user = await User.create({
            provider: 'microsoft',
            providerId: profile.id,
            name,
            email,
            picture,
          });
        }

        return done(null, user);
      } catch (err) {
        console.error('❌ Microsoft Strategy Error:', err);
        return done(err, null);
      }
    }
  )
);

module.exports = passport;
