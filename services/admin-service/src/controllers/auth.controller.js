'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse } = require('../../../../shared');
const adminAuthService = require('../services/adminAuth.service');

const logger = createLogger('admin-service:auth-controller');

/**
 * POST /auth/login
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const result = await adminAuthService.login(email, password, req);

    // Set refresh token as httpOnly cookie
    res.cookie('admin_refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      path: '/api/v1/admin/auth',
    });

    successResponse(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      admin: result.admin,
    }, 'Login successful');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /auth/refresh
 */
async function refresh(req, res, next) {
  try {
    const token = req.body.refreshToken || req.cookies.admin_refresh_token;
    const result = await adminAuthService.refreshToken(token, req);

    res.cookie('admin_refresh_token', result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/api/v1/admin/auth',
    });

    successResponse(res, {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    }, 'Token refreshed');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /auth/logout
 */
async function logout(req, res, next) {
  try {
    const accessToken = req.headers.authorization?.replace('Bearer ', '');
    const refreshToken = req.body.refreshToken || req.cookies.admin_refresh_token;

    await adminAuthService.logout(accessToken, refreshToken);

    res.clearCookie('admin_refresh_token', { path: '/api/v1/admin/auth' });
    res.clearCookie('admin_token');

    successResponse(res, null, 'Logged out successfully');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /auth/me
 */
async function getProfile(req, res, next) {
  try {
    const profile = await adminAuthService.getProfile(req.admin.id);
    successResponse(res, profile);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /auth/me
 */
async function updateProfile(req, res, next) {
  try {
    const profile = await adminAuthService.updateProfile(req.admin.id, req.body);
    successResponse(res, profile, 'Profile updated');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  login,
  refresh,
  logout,
  getProfile,
  updateProfile,
};
