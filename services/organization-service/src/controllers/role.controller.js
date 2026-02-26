'use strict';

const { createLogger, success, created } = require('../../../../shared');
const roleService = require('../services/role.service');
const db = require('../models');

const logger = createLogger('organization-service:role-controller');

/**
 * GET /roles — List roles for an organization (from query param orgId).
 */
async function list(req, res, next) {
  try {
    const orgId = req.query.orgId;
    if (!orgId) {
      const { ValidationError } = require('../../../../shared');
      return next(new ValidationError('orgId query parameter is required'));
    }
    const roles = await roleService.listRoles(db, orgId);
    return success(res, roles, 'Roles retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /roles/:id — Get a single role.
 */
async function get(req, res, next) {
  try {
    const role = await roleService.getRole(db, req.params.id);
    return success(res, role, 'Role retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /roles — Create a custom role.
 */
async function create(req, res, next) {
  try {
    const orgId = req.query.orgId;
    if (!orgId) {
      const { ValidationError } = require('../../../../shared');
      return next(new ValidationError('orgId query parameter is required'));
    }
    const role = await roleService.createRole(db, orgId, req.body);
    return created(res, role, 'Role created');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /roles/:id — Update a custom role.
 */
async function update(req, res, next) {
  try {
    const role = await roleService.updateRole(db, req.params.id, req.body);
    return success(res, role, 'Role updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /roles/:id — Delete a custom role.
 */
async function remove(req, res, next) {
  try {
    const result = await roleService.deleteRole(db, req.params.id);
    return success(res, result, 'Role deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  list,
  get,
  create,
  update,
  remove,
};
