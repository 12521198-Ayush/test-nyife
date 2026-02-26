'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse, paginated: paginatedResponse } = require('../../../../shared');
const userService = require('../services/user.service');

const logger = createLogger('admin-service:user-controller');

/**
 * GET /users
 */
async function listUsers(req, res, next) {
  try {
    const { page, limit, search, status } = req.query;
    const result = await userService.listUsers({ page, limit, search, status });

    if (result.meta) {
      return paginatedResponse(res, result.data, result.meta.total, result.meta.page, result.meta.limit);
    }

    successResponse(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /users/:id
 */
async function getUserDetail(req, res, next) {
  try {
    const result = await userService.getUserDetail(req.params.id);
    successResponse(res, result);
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /users/:id/suspend
 */
async function suspendUser(req, res, next) {
  try {
    const result = await userService.suspendUser(req.params.id, req.admin.id, req.body.reason);
    successResponse(res, result, 'User suspended');
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /users/:id/activate
 */
async function activateUser(req, res, next) {
  try {
    const result = await userService.activateUser(req.params.id, req.admin.id);
    successResponse(res, result, 'User activated');
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /users/:id
 */
async function deleteUser(req, res, next) {
  try {
    const result = await userService.deleteUser(req.params.id, req.admin.id);
    successResponse(res, result, 'User deleted');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /users/:id/impersonate
 */
async function impersonateUser(req, res, next) {
  try {
    const result = await userService.impersonateUser(req.params.id, req.admin.id, req);
    successResponse(res, result, 'Impersonation token generated');
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  getUserDetail,
  suspendUser,
  activateUser,
  deleteUser,
  impersonateUser,
};
