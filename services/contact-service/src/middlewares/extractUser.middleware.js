'use strict';

const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('contact-service:extract-user');

/**
 * Extract user identity from gateway-injected headers.
 */
function extractUser(req, _res, next) {
  const userId = req.headers['x-user-id'];
  const userEmail = req.headers['x-user-email'];
  const organizationId = req.headers['x-organization-id'];

  if (!userId) {
    logger.warn('Missing x-user-id header', {
      path: req.originalUrl,
      method: req.method,
    });
    return next(new UnauthorizedError('Authentication required'));
  }

  if (!organizationId) {
    logger.warn('Missing x-organization-id header', {
      path: req.originalUrl,
      method: req.method,
    });
    return next(new UnauthorizedError('Organization context required'));
  }

  req.user = {
    id: userId,
    email: userEmail || null,
    organizationId,
  };

  return next();
}

module.exports = { extractUser };
