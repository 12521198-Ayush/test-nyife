'use strict';

const jwt = require('jsonwebtoken');
const { UnauthorizedError, createLogger, ErrorCodes } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('auth-service:auth-middleware');

/**
 * Authentication middleware.
 * Extracts JWT from cookie (access_token) or Authorization header (Bearer <token>).
 * Checks if the access token is blacklisted in Redis.
 * Attaches decoded user to req.user.
 */
async function authenticate(req, _res, next) {
  try {
    let token = null;

    // 1. Try cookie
    if (req.cookies && req.cookies.access_token) {
      token = req.cookies.access_token;
    }

    // 2. Try Authorization header
    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        token = parts[1];
      }
    }

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    // 3. Check if token is blacklisted
    const redis = getRedisClient();
    const isBlacklisted = await redis.get(`bl:${token}`);
    if (isBlacklisted) {
      throw new UnauthorizedError('Token has been revoked');
    }

    // 4. Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      isSuperAdmin: decoded.isSuperAdmin,
    };
    req.accessToken = token;

    return next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return next(err);
    }
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Access token expired'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new UnauthorizedError('Invalid access token'));
    }
    logger.error('Auth middleware error', { error: err.message });
    return next(new UnauthorizedError('Authentication failed'));
  }
}

module.exports = { authenticate };
