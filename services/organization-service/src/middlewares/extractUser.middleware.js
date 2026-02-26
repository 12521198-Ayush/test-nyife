'use strict';

const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('organization-service:extract-user');

/**
 * Extract user identity from gateway-injected headers.
 * The API gateway authenticates the request and sets x-user-id and x-user-email.
 */
function extractUser(req, _res, next) {
  const userId = req.headers['x-user-id'];
  const userEmail = req.headers['x-user-email'];

  if (!userId) {
    logger.warn('Missing x-user-id header', {
      path: req.originalUrl,
      method: req.method,
    });
    return next(new UnauthorizedError('Authentication required'));
  }

  req.user = {
    id: userId,
    email: userEmail || null,
  };

  return next();
}

module.exports = { extractUser };
