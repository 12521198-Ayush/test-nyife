'use strict';

const { createLogger, response: { success, created, paginated } } = require('../../../../shared');
const automationService = require('../services/automation.service');

const logger = createLogger('automation-service:automation-ctrl');

/**
 * GET /api/v1/automations
 */
async function listRules(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit, search, type, isActive } = req.query;

    const result = await automationService.listRules(organizationId, { page, limit, search, type, isActive });
    return paginated(res, result.rules, result.total, result.page, result.limit, 'Automation rules retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/automations
 */
async function createRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    const rule = await automationService.createRule(organizationId, req.body);
    return created(res, rule, 'Automation rule created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/automations/:id
 */
async function getRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    const rule = await automationService.getRule(organizationId, req.params.id);
    return success(res, rule, 'Automation rule retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/automations/:id
 */
async function updateRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    const rule = await automationService.updateRule(organizationId, req.params.id, req.body);
    return success(res, rule, 'Automation rule updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/v1/automations/:id
 */
async function deleteRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    await automationService.deleteRule(organizationId, req.params.id);
    return success(res, null, 'Automation rule deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/automations/:id/toggle
 */
async function toggleRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    const rule = await automationService.toggleRule(organizationId, req.params.id);
    return success(res, rule, `Automation rule ${rule.isActive ? 'activated' : 'deactivated'}`);
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/automations/:id/test
 */
async function testRule(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await automationService.testRule(organizationId, req.params.id, req.body);
    return success(res, result, 'Automation rule test completed');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRules,
  createRule,
  getRule,
  updateRule,
  deleteRule,
  toggleRule,
  testRule,
};
