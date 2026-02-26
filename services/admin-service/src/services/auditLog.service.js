'use strict';

const { Op } = require('sequelize');
const { createLogger } = require('../../../../shared');
const db = require('../models');
const { publishEvent } = require('../kafka/producer');

const logger = createLogger('admin-service:audit-log');

const { AdminAuditLog, Admin } = db;

/**
 * Create an audit log entry.
 */
async function create(adminId, action, targetType, targetId, details, req) {
  try {
    const entry = await AdminAuditLog.create({
      adminId,
      action,
      targetType: targetType || null,
      targetId: targetId ? String(targetId) : null,
      details: details || null,
      ipAddress: req?.ip || null,
      userAgent: req?.headers?.['user-agent'] || null,
    });

    // Publish to Kafka (fire-and-forget)
    publishEvent('admin.action.logged', adminId, {
      adminId,
      action,
      targetType,
      targetId,
      details,
    }).catch(() => {}); // swallow errors

    return entry;
  } catch (err) {
    logger.error('Failed to create audit log', { adminId, action, error: err.message });
    // Don't throw — audit logging should not break the main flow
    return null;
  }
}

/**
 * List audit logs with pagination and filters.
 */
async function list({ page = 1, limit = 20, adminId, action, dateFrom, dateTo }) {
  const where = {};

  if (adminId) {
    where.adminId = adminId;
  }

  if (action) {
    where.action = { [Op.like]: `%${action}%` };
  }

  if (dateFrom || dateTo) {
    where.createdAt = {};
    if (dateFrom) where.createdAt[Op.gte] = new Date(dateFrom);
    if (dateTo) where.createdAt[Op.lte] = new Date(dateTo);
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await AdminAuditLog.findAndCountAll({
    where,
    include: [
      {
        model: Admin,
        as: 'admin',
        attributes: ['id', 'email', 'firstName', 'lastName', 'role'],
      },
    ],
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });

  return { data: rows, total: count };
}

module.exports = {
  create,
  list,
};
