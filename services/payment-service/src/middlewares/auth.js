'use strict';

const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('payment-service:auth-middleware');

/**
 * Authentication middleware.
 * Extracts user context from headers set by the API gateway.
 * x-user-id, x-user-email, x-organization-id
 */
function authenticate(req, _res, next) {
  try {
    const userId = req.headers['x-user-id'];
    const userEmail = req.headers['x-user-email'];
    const organizationId = req.headers['x-organization-id'];

    if (!userId) {
      throw new UnauthorizedError('Authentication required – missing x-user-id header');
    }

    if (!organizationId) {
      throw new UnauthorizedError('Organization context required – missing x-organization-id header');
    }

    req.user = {
      id: userId,
      email: userEmail || null,
    };
    req.organizationId = organizationId;

    return next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return next(err);
    }
    logger.error('Auth middleware error', { error: err.message });
    return next(new UnauthorizedError('Authentication failed'));
  }
}

module.exports = { authenticate };
