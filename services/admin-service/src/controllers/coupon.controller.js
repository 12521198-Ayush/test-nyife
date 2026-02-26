'use strict';

const axios = require('axios');
const {
  createLogger,
  AppError,
} = require('../../../../shared');
const { success: successResponse, created: createdResponse, paginated: paginatedResponse } = require('../../../../shared');

const logger = createLogger('admin-service:coupon-controller');

const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';

function internalHeaders() {
  return {
    'X-Internal-Service': 'admin-service',
    'Content-Type': 'application/json',
  };
}

/**
 * GET /coupons
 */
async function listCoupons(req, res, next) {
  try {
    const params = new URLSearchParams(req.query);
    const result = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/coupons?${params}`,
      { headers: internalHeaders(), timeout: 10000 },
    );

    const data = result.data;
    if (data.meta && data.meta.total !== undefined) {
      return paginatedResponse(res, data.data, data.meta.total, data.meta.page, data.meta.limit);
    }

    successResponse(res, data.data || data);
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to fetch coupons', err.response?.status || 500));
  }
}

/**
 * GET /coupons/:id
 */
async function getCoupon(req, res, next) {
  try {
    const result = await axios.get(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/coupons/${req.params.id}`,
      { headers: internalHeaders(), timeout: 10000 },
    );
    successResponse(res, result.data.data || result.data);
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to fetch coupon', err.response?.status || 500));
  }
}

/**
 * POST /coupons
 */
async function createCoupon(req, res, next) {
  try {
    const result = await axios.post(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/coupons`,
      req.body,
      { headers: internalHeaders(), timeout: 10000 },
    );
    createdResponse(res, result.data.data || result.data, 'Coupon created');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to create coupon', err.response?.status || 500));
  }
}

/**
 * PUT /coupons/:id
 */
async function updateCoupon(req, res, next) {
  try {
    const result = await axios.put(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/coupons/${req.params.id}`,
      req.body,
      { headers: internalHeaders(), timeout: 10000 },
    );
    successResponse(res, result.data.data || result.data, 'Coupon updated');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to update coupon', err.response?.status || 500));
  }
}

/**
 * DELETE /coupons/:id
 */
async function deleteCoupon(req, res, next) {
  try {
    await axios.delete(
      `${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/coupons/${req.params.id}`,
      { headers: internalHeaders(), timeout: 10000 },
    );
    successResponse(res, null, 'Coupon deleted');
  } catch (err) {
    next(new AppError(err.response?.data?.error?.message || 'Failed to delete coupon', err.response?.status || 500));
  }
}

module.exports = {
  listCoupons,
  getCoupon,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};
