'use strict';

const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { success, createLogger, hashToken } = require('../../../../shared');
const OAuthService = require('../services/oauth.service');
const db = require('../models');

const logger = createLogger('auth-service:oauth-controller');
const oauthService = new OAuthService(db);

/**
 * Helper: generate tokens + set cookies after OAuth login.
 */
async function issueTokensAndRespond(user, res) {
  const accessToken = jwt.sign(
    { userId: user.id, email: user.email, isSuperAdmin: user.isSuperAdmin || false },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' },
  );

  const rawRefreshToken = crypto.randomBytes(40).toString('hex');
  const hashedRefreshToken = hashToken(rawRefreshToken);
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  await db.RefreshToken.create({
    userId: user.id,
    token: hashedRefreshToken,
    expiresAt,
  });

  const isProduction = process.env.NODE_ENV === 'production';

  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'Strict' : 'Lax',
    domain: process.env.COOKIE_DOMAIN || undefined,
    path: '/',
    maxAge: 15 * 60 * 1000,
  });

  res.cookie('refresh_token', rawRefreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'Strict' : 'Lax',
    domain: process.env.COOKIE_DOMAIN || undefined,
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return { user, accessToken, refreshToken: rawRefreshToken };
}

/**
 * GET /oauth/google/callback
 */
async function googleCallback(req, res, next) {
  try {
    const profile = req.user; // passport attaches this
    const user = await oauthService.findOrCreateOAuthUser({
      provider: 'google',
      providerId: profile.id,
      email: profile.emails && profile.emails[0] ? profile.emails[0].value : '',
      firstName: profile.name ? profile.name.givenName : profile.displayName || '',
      lastName: profile.name ? profile.name.familyName : '',
      accessToken: profile.accessToken,
      refreshToken: profile.refreshToken,
    });

    const result = await issueTokensAndRespond(user, res);

    // Redirect to frontend with tokens (or return JSON)
    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:5173';
    return res.redirect(`${frontendUrl}/auth/oauth-callback?token=${result.accessToken}`);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /oauth/facebook/callback
 */
async function facebookCallback(req, res, next) {
  try {
    const profile = req.user;
    const user = await oauthService.findOrCreateOAuthUser({
      provider: 'facebook',
      providerId: profile.id,
      email: profile.emails && profile.emails[0] ? profile.emails[0].value : '',
      firstName: profile.name ? profile.name.givenName : profile.displayName || '',
      lastName: profile.name ? profile.name.familyName : '',
      accessToken: profile.accessToken,
      refreshToken: profile.refreshToken,
    });

    const result = await issueTokensAndRespond(user, res);

    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:5173';
    return res.redirect(`${frontendUrl}/auth/oauth-callback?token=${result.accessToken}`);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  googleCallback,
  facebookCallback,
};
