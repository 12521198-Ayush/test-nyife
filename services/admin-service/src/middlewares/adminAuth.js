'use strict';

const jwt = require('jsonwebtoken');
const { UnauthorizedError, createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('admin-service:auth-middleware');

/**
 * Verify admin JWT from Authorization header or cookie.
 * Attaches req.admin = { id, email, role, permissions }.
 */
async function adminAuth(req, _res, next) {
  try {
    let token = null;

    // 1. Try Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7);
    }

    // 2. Fallback to cookie
    if (!token && req.cookies && req.cookies.admin_token) {
      token = req.cookies.admin_token;
    }

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    // 3. Check Redis blacklist
    const redis = getRedisClient();
    const isBlacklisted = await redis.get(`blacklist:${token}`);
    if (isBlacklisted) {
      throw new UnauthorizedError('Token has been revoked');
    }

    // 4. Verify token
    const decoded = jwt.verify(token, process.env.ADMIN_JWT_SECRET);

    if (decoded.type !== 'admin_access') {
      throw new UnauthorizedError('Invalid token type');
    }

    req.admin = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
      permissions: decoded.permissions || [],
    };

    next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return next(err);
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new UnauthorizedError('Invalid token'));
    }
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Token expired'));
    }
    logger.error('Admin auth middleware error', { error: err.message });
    next(new UnauthorizedError('Authentication failed'));
  }
}

module.exports = { adminAuth };
