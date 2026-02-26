'use strict';

const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('whatsapp-service:extract-user');

/**
 * Extract user identity from gateway-injected headers.
 * The API gateway authenticates the request and sets x-user-id, x-user-email, x-organization-id.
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

  req.user = {
    id: userId,
    email: userEmail || null,
    organizationId: organizationId || null,
  };

  return next();
}

module.exports = { extractUser };
