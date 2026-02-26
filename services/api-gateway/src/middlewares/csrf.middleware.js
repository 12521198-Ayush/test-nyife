'use strict';

const { ForbiddenError, createLogger } = require('../../../../shared');

const logger = createLogger('api-gateway:csrf');

// Methods that mutate state and need CSRF validation
const PROTECTED_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Paths that are exempt from CSRF (webhooks, health, etc.)
const EXEMPT_PREFIXES = [
  '/api/v1/webhooks',
  '/health',
];

/**
 * CSRF protection middleware.
 *
 * On mutating requests the X-CSRF-Token header must match the csrf cookie.
 * Skipped for:
 *  - Safe methods (GET, HEAD, OPTIONS)
 *  - Webhook routes
 *  - Requests authenticated via API key (req.apiKeyAuth)
 */
function csrfMiddleware(req, _res, next) {
  // Skip safe methods
  if (!PROTECTED_METHODS.has(req.method)) {
    return next();
  }

  // Skip exempt paths
  if (EXEMPT_PREFIXES.some((prefix) => req.path.startsWith(prefix))) {
    return next();
  }

  // Skip when authenticated via API key (machine-to-machine)
  if (req.apiKeyAuth) {
    return next();
  }

  const csrfCookie = req.cookies && req.cookies.csrf;
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader) {
    logger.warn('CSRF token missing', { path: req.path, method: req.method });
    return next(new ForbiddenError('CSRF token missing'));
  }

  if (csrfCookie !== csrfHeader) {
    logger.warn('CSRF token mismatch', { path: req.path, method: req.method });
    return next(new ForbiddenError('CSRF token mismatch'));
  }

  return next();
}

module.exports = { csrfMiddleware };
