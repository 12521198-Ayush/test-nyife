'use strict';

const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('support-service:auth');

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

  req.user = {
    id: userId,
    email: userEmail || null,
    organizationId: organizationId || null,
  };

  return next();
}

/**
 * Check if request is from a super admin.
 */
function requireSuperAdmin(req, _res, next) {
  const isSuperAdmin = req.headers['x-user-is-super-admin'] === 'true';

  if (!isSuperAdmin) {
    logger.warn('Non-admin attempted admin route', {
      userId: req.user?.id,
      path: req.originalUrl,
    });
    return next(new UnauthorizedError('Super admin access required'));
  }

  req.user.isSuperAdmin = true;
  return next();
}

module.exports = { extractUser, requireSuperAdmin };
