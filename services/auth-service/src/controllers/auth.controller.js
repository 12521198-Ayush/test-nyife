'use strict';

const { success, created, createLogger } = require('../../../../shared');
const AuthService = require('../services/auth.service');
const db = require('../models');

const logger = createLogger('auth-service:auth-controller');
const authService = new AuthService(db);

/**
 * POST /register
 */
async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);
    return created(res, result, 'Registration successful. Please verify your email.');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /login
 */
async function login(req, res, next) {
  try {
    const ip = req.ip || req.connection.remoteAddress;
    const result = await authService.login({ ...req.body, ip });

    // Set refresh token as HTTP-only cookie
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'Strict' : 'Lax',
      domain: process.env.COOKIE_DOMAIN || undefined,
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    });

    // Also set access token as HTTP-only cookie
    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'Strict' : 'Lax',
      domain: process.env.COOKIE_DOMAIN || undefined,
      path: '/',
      maxAge: 15 * 60 * 1000, // 15 min
    });

    return success(res, {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    }, 'Login successful');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /refresh
 */
async function refresh(req, res, next) {
  try {
    // Read from cookie first, then body
    const rawRefreshToken = req.cookies.refresh_token || req.body.refreshToken;
    const result = await authService.refreshToken(rawRefreshToken);

    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'Strict' : 'Lax',
      domain: process.env.COOKIE_DOMAIN || undefined,
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.cookie('access_token', result.accessToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'Strict' : 'Lax',
      domain: process.env.COOKIE_DOMAIN || undefined,
      path: '/',
      maxAge: 15 * 60 * 1000,
    });

    return success(res, result, 'Token refreshed');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /logout
 */
async function logout(req, res, next) {
  try {
    const accessToken = req.accessToken;
    const rawRefreshToken = req.cookies.refresh_token || req.body.refreshToken;

    await authService.logout(accessToken, rawRefreshToken);

    // Clear cookies
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });

    return success(res, null, 'Logged out successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /verify-email
 */
async function verifyEmail(req, res, next) {
  try {
    const { token } = req.body;
    const user = await authService.verifyEmail(token);
    return success(res, user, 'Email verified successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /forgot-password
 */
async function forgotPassword(req, res, next) {
  try {
    await authService.forgotPassword(req.body.email);
    // Always return success to prevent email enumeration
    return success(res, null, 'If an account with that email exists, a password reset OTP has been sent.');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /reset-password
 */
async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body);
    return success(res, null, 'Password has been reset successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /me
 */
async function getMe(req, res, next) {
  try {
    const user = await authService.getMe(req.user.id);
    return success(res, user, 'User profile retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /me/password
 */
async function changePassword(req, res, next) {
  try {
    await authService.changePassword(req.user.id, req.body);
    // Clear cookies so user must re-login
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    return success(res, null, 'Password changed successfully. Please log in again.');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  verifyEmail,
  forgotPassword,
  resetPassword,
  getMe,
  changePassword,
};
