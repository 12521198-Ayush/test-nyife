'use strict';

const axios = require('axios');
const { ForbiddenError, createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');
const services = require('../config/services');

const logger = createLogger('api-gateway:rbac');

const PERMISSION_CACHE_TTL = 300; // 5 minutes in seconds

/**
 * Middleware factory that checks whether the authenticated user has the
 * required permission (resource + action) within the current organisation.
 *
 * Usage:  router.post('/campaigns', auth, checkPermission('campaigns', 'create'), proxy)
 *
 * SuperAdmins bypass all permission checks.
 */
function checkPermission(resource, action) {
  return async (req, _res, next) => {
    try {
      // SuperAdmins can do anything
      if (req.user && req.user.isSuperAdmin) {
        return next();
      }

      if (!req.user || !req.user.userId) {
        throw new ForbiddenError('User context missing — cannot evaluate permissions');
      }

      // Organisation ID comes from header or cookie
      const orgId = req.headers['x-organization-id'] || (req.cookies && req.cookies.nyife_org_id) || null;
      if (!orgId) {
        throw new ForbiddenError('Organization context is required');
      }

      const userId = req.user.userId;
      const cacheKey = `perms:${userId}:${orgId}`;

      // 1. Try Redis cache
      const redis = getRedisClient();
      let permissions;

      const cached = await redis.get(cacheKey);
      if (cached) {
        permissions = JSON.parse(cached);
      } else {
        // 2. Fetch from organisation service
        const url = `${services.organization}/api/v1/organizations/permissions`;
        const { data } = await axios.get(url, {
          params: { userId, orgId },
          headers: {
            'x-user-id': userId,
            'x-user-email': req.user.email,
            'x-user-is-super-admin': String(req.user.isSuperAdmin),
            'x-request-id': req.id,
          },
          timeout: 5000,
        });

        permissions = data.data; // response wrapper: { success, data: [...] }
        await redis.set(cacheKey, JSON.stringify(permissions), 'EX', PERMISSION_CACHE_TTL);
      }

      // 3. Evaluate
      const hasPermission = Array.isArray(permissions) && permissions.some(
        (p) => p.resource === resource && (p.action === action || p.action === '*'),
      );

      if (!hasPermission) {
        logger.warn('Permission denied', { userId, orgId, resource, action });
        throw new ForbiddenError(`You do not have permission to ${action} ${resource}`);
      }

      return next();
    } catch (err) {
      if (err instanceof ForbiddenError) return next(err);
      logger.error('RBAC check failed', { error: err.message });
      return next(new ForbiddenError('Permission check failed'));
    }
  };
}

module.exports = { checkPermission };
