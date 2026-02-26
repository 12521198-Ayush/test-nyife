'use strict';

const { createLogger } = require('../../../../shared');
const { paginated: paginatedResponse } = require('../../../../shared');
const auditLogService = require('../services/auditLog.service');

const logger = createLogger('admin-service:audit-log-controller');

/**
 * GET /audit-logs
 */
async function listAuditLogs(req, res, next) {
  try {
    const { page = 1, limit = 20, adminId, action, dateFrom, dateTo } = req.query;

    const result = await auditLogService.list({
      page: Number(page),
      limit: Number(limit),
      adminId,
      action,
      dateFrom,
      dateTo,
    });

    paginatedResponse(res, result.data, result.total, page, limit);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listAuditLogs,
};
