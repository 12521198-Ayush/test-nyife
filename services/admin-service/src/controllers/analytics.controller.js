'use strict';

const { createLogger } = require('../../../../shared');
const { success: successResponse } = require('../../../../shared');
const analyticsService = require('../services/analytics.service');

const logger = createLogger('admin-service:analytics-controller');

/**
 * GET /analytics/overview
 */
async function getOverview(req, res, next) {
  try {
    const data = await analyticsService.getOverview();
    successResponse(res, data);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /analytics/revenue
 */
async function getRevenue(req, res, next) {
  try {
    const { dateFrom, dateTo } = req.query;
    const data = await analyticsService.getRevenue(dateFrom, dateTo);
    successResponse(res, data);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /analytics/users
 */
async function getUsers(req, res, next) {
  try {
    const { dateFrom, dateTo } = req.query;
    const data = await analyticsService.getUserGrowth(dateFrom, dateTo);
    successResponse(res, data);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /analytics/messages
 */
async function getMessages(req, res, next) {
  try {
    const { dateFrom, dateTo } = req.query;
    const data = await analyticsService.getMessages(dateFrom, dateTo);
    successResponse(res, data);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOverview,
  getRevenue,
  getUsers,
  getMessages,
};
