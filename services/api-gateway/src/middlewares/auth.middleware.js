'use strict';

const jwt = require('jsonwebtoken');
const { UnauthorizedError, createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('api-gateway:auth');

/**
 * List of routes that do NOT require authentication.
 * Matched by prefix + method.
 */
const PUBLIC_ROUTES = [
  { path: '/api/v1/auth/register', method: 'POST' },
  { path: '/api/v1/auth/login', method: 'POST' },
  { path: '/api/v1/auth/refresh', method: 'POST' },
  { path: '/api/v1/auth/forgot-password', method: 'POST' },
  { path: '/api/v1/auth/reset-password', method: 'POST' },
  { path: '/api/v1/auth/verify-email', method: 'POST' },
  { path: '/api/v1/auth/oauth', method: 'ALL' },         // OAuth redirects (GET & POST)
  { path: '/api/v1/webhooks/meta', method: 'ALL' },       // WhatsApp webhooks
  { path: '/health', method: 'GET' },
];

/**
 * Check if the incoming request matches a public (unauthenticated) route.
 */
function isPublicRoute(req) {
  const { path, method } = req;
  return PUBLIC_ROUTES.some((route) => {
    const methodMatch = route.method === 'ALL' || route.method === method;
    const pathMatch = path === route.path || path.startsWith(`${route.path}/`) || path.startsWith(route.path);
    return methodMatch && pathMatch;
  });
}

/**
 * Express middleware — verifies JWT and attaches user context to req.
 */
async function authMiddleware(req, _res, next) {
  try {
    // Skip authentication for public routes
    if (isPublicRoute(req)) {
      return next();
    }

    // 1. Extract token from cookie or Authorization header
    let token = null;

    if (req.cookies && req.cookies.nyife_access_token) {
      token = req.cookies.nyife_access_token;
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    // 2. Verify JWT signature & expiry
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: process.env.JWT_ISSUER || 'nyife',
    });

    // 3. Check if token is blacklisted (logged-out / revoked)
    const redis = getRedisClient();
    const isBlacklisted = await redis.get(`bl:${token}`);
    if (isBlacklisted) {
      throw new UnauthorizedError('Token has been revoked');
    }

    // 4. Attach user context
    req.user = {
      userId: decoded.userId || decoded.sub,
      email: decoded.email,
      isSuperAdmin: decoded.isSuperAdmin || false,
    };

    logger.debug('Request authenticated', { userId: req.user.userId, path: req.path });

    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Token has expired'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new UnauthorizedError('Invalid token'));
    }
    return next(err);
  }
}

module.exports = { authMiddleware, isPublicRoute };
