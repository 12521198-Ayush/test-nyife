'use strict';

const axios = require('axios');
const {
  createLogger,
  AppError,
} = require('../../../../shared');
const { success: successResponse, created: createdResponse, paginated: paginatedResponse } = require('../../../../shared');
const auditLogService = require('../services/auditLog.service');

const logger = createLogger('admin-service:plan-controller');

const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';

function internalHeaders() {
  return {
    'X-Internal-Service': 'admin-service',
    'Content-Type': 'application/json',
  };
}

/**
 * GET /plans
 */
async function listPlans(req, res, next) {
  try {
    const result = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/plans`,
      { headers: internalHeaders(), timeout: 10000 },
    );
    successResponse(res, result.data.data || result.data);
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to fetch plans', err.response?.status || 500));
  }
}

/**
 * POST /plans
 */
async function createPlan(req, res, next) {
  try {
    const result = await axios.post(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/plans`,
      req.body,
      { headers: internalHeaders(), timeout: 10000 },
    );

    await auditLogService.create(
      req.admin.id,
      'plan.created',
      'plan',
      result.data.data?.id || null,
      { plan: req.body },
      req,
    );

    createdResponse(res, result.data.data || result.data, 'Plan created');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to create plan', err.response?.status || 500));
  }
}

/**
 * PUT /plans/:id
 */
async function updatePlan(req, res, next) {
  try {
    const result = await axios.put(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/plans/${req.params.id}`,
      req.body,
      { headers: internalHeaders(), timeout: 10000 },
    );

    await auditLogService.create(
      req.admin.id,
      'plan.updated',
      'plan',
      req.params.id,
      { changes: req.body },
      req,
    );

    successResponse(res, result.data.data || result.data, 'Plan updated');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to update plan', err.response?.status || 500));
  }
}

/**
 * DELETE /plans/:id
 */
async function deletePlan(req, res, next) {
  try {
    await axios.delete(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/plans/${req.params.id}`,
      { headers: internalHeaders(), timeout: 10000 },
    );

    await auditLogService.create(
      req.admin.id,
      'plan.deactivated',
      'plan',
      req.params.id,
      null,
      req,
    );

    successResponse(res, null, 'Plan deactivated');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to deactivate plan', err.response?.status || 500));
  }
}

/**
 * GET /subscriptions
 */
async function listSubscriptions(req, res, next) {
  try {
    const params = new URLSearchParams(req.query);
    const result = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/all?${params}`,
      { headers: internalHeaders(), timeout: 10000 },
    );

    const data = result.data;
    if (data.meta && data.meta.total !== undefined) {
      return paginatedResponse(res, data.data, data.meta.total, data.meta.page, data.meta.limit);
    }

    successResponse(res, data.data || data);
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to fetch subscriptions', err.response?.status || 500));
  }
}

/**
 * PUT /subscriptions/:id
 */
async function modifySubscription(req, res, next) {
  try {
    const result = await axios.put(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/${req.params.id}`,
      req.body,
      { headers: internalHeaders(), timeout: 10000 },
    );

    await auditLogService.create(
      req.admin.id,
      'subscription.modified',
      'subscription',
      req.params.id,
      { changes: req.body },
      req,
    );

    successResponse(res, result.data.data || result.data, 'Subscription modified');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to modify subscription', err.response?.status || 500));
  }
}

module.exports = {
  listPlans,
  createPlan,
  updatePlan,
  deletePlan,
  listSubscriptions,
  modifySubscription,
};
