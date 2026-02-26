'use strict';

const {
  createLogger,
  response: { success },
  ValidationError,
} = require('../../../../shared');
const dashboardService = require('../services/dashboard.service');
const analyticsService = require('../services/analytics.service');

const logger = createLogger('analytics-service:analytics-controller');

/**
 * GET /dashboard — Overview metrics.
 */
async function getDashboard(req, res, next) {
  try {
    const { organizationId } = req.user;
    if (!organizationId) {
      return next(new ValidationError('Organization ID required'));
    }

    const data = await dashboardService.getDashboard(organizationId);
    return success(res, data, 'Dashboard retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /messages — Message analytics with date range.
 */
async function getMessageAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo, groupBy } = req.query;

    const data = await analyticsService.getMessageAnalytics(organizationId, dateFrom, dateTo, groupBy);
    return success(res, data, 'Message analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /campaigns — Campaign performance metrics.
 */
async function getCampaignAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo } = req.query;

    const data = await analyticsService.getCampaignAnalytics(organizationId, dateFrom, dateTo);
    return success(res, data, 'Campaign analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /contacts — Contact growth over time.
 */
async function getContactAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo, groupBy } = req.query;

    const data = await analyticsService.getContactAnalytics(organizationId, dateFrom, dateTo, groupBy);
    return success(res, data, 'Contact analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /conversations — Conversation analytics.
 */
async function getConversationAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo } = req.query;

    const data = await analyticsService.getConversationAnalytics(organizationId, dateFrom, dateTo);
    return success(res, data, 'Conversation analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /agents — Agent performance analytics.
 */
async function getAgentAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo, userId } = req.query;

    const data = await analyticsService.getAgentAnalytics(organizationId, dateFrom, dateTo, userId);
    return success(res, data, 'Agent analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /wallet — Wallet/spending analytics.
 */
async function getWalletAnalytics(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { dateFrom, dateTo, groupBy } = req.query;

    const data = await analyticsService.getWalletAnalytics(organizationId, dateFrom, dateTo, groupBy);
    return success(res, data, 'Wallet analytics retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /export — CSV export.
 */
async function exportCSV(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { type, dateFrom, dateTo } = req.query;

    const csv = await analyticsService.exportToCSV(organizationId, type, dateFrom, dateTo);

    const filename = `${type}_analytics_${dateFrom}_to_${dateTo}.csv`;
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    return res.send(csv);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
  getMessageAnalytics,
  getCampaignAnalytics,
  getContactAnalytics,
  getConversationAnalytics,
  getAgentAnalytics,
  getWalletAnalytics,
  exportCSV,
};
