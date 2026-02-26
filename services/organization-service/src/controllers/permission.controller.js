'use strict';

const { createLogger, success } = require('../../../../shared');
const permissionService = require('../services/permission.service');
const db = require('../models');

const logger = createLogger('organization-service:permission-controller');

/**
 * GET /permissions — List all resources and their actions (for RBAC UI).
 */
async function listResources(req, res, next) {
  try {
    const resources = await permissionService.listResources(db);
    return success(res, resources, 'Resources retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /permissions/check — Check a specific permission.
 * Query params: userId, orgId, resource, action
 * Used by the API gateway for RBAC enforcement.
 */
async function checkPermission(req, res, next) {
  try {
    const { userId, orgId, resource, action } = req.query;
    const result = await permissionService.checkPermission(db, userId, orgId, resource, action);
    return success(res, result, result.allowed ? 'Permission granted' : 'Permission denied');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listResources,
  checkPermission,
};
