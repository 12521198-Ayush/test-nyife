'use strict';

const { ForbiddenError } = require('../../../../shared');

/**
 * Check that the authenticated admin has the required permissions.
 * Super_admin role bypasses all permission checks.
 *
 * @param  {...string} requiredPermissions - One or more permission strings
 * @returns {Function} Express middleware
 */
function checkPermission(...requiredPermissions) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(new ForbiddenError('Access denied'));
    }

    // Super admin bypasses all permission checks
    if (req.admin.role === 'super_admin') {
      return next();
    }

    const adminPermissions = req.admin.permissions || [];
    const hasPermission = requiredPermissions.every((perm) => adminPermissions.includes(perm));

    if (!hasPermission) {
      return next(new ForbiddenError(`Insufficient permissions. Required: ${requiredPermissions.join(', ')}`));
    }

    next();
  };
}

module.exports = { checkPermission };
