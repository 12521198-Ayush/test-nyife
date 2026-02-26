'use strict';

const { createLogger, response: { success, created, paginated } } = require('../../../../shared');
const webhookService = require('../services/webhook.service');

const logger = createLogger('automation-service:webhook-ctrl');

/**
 * GET /api/v1/webhooks
 */
async function listWebhooks(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit, search, isActive } = req.query;

    const result = await webhookService.listWebhooks(organizationId, { page, limit, search, isActive });
    return paginated(res, result.webhooks, result.total, result.page, result.limit, 'Outgoing webhooks retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/v1/webhooks
 */
async function createWebhook(req, res, next) {
  try {
    const { organizationId } = req.user;
    const webhook = await webhookService.createWebhook(organizationId, req.body);
    return created(res, webhook, 'Outgoing webhook created');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/webhooks/:id
 */
async function getWebhook(req, res, next) {
  try {
    const { organizationId } = req.user;
    const webhook = await webhookService.getWebhook(organizationId, req.params.id);
    return success(res, webhook, 'Outgoing webhook retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /api/v1/webhooks/:id
 */
async function updateWebhook(req, res, next) {
  try {
    const { organizationId } = req.user;
    const webhook = await webhookService.updateWebhook(organizationId, req.params.id, req.body);
    return success(res, webhook, 'Outgoing webhook updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/v1/webhooks/:id
 */
async function deleteWebhook(req, res, next) {
  try {
    const { organizationId } = req.user;
    await webhookService.deleteWebhook(organizationId, req.params.id);
    return success(res, null, 'Outgoing webhook deleted');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/v1/webhooks/:id/calls
 */
async function listCalls(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit } = req.query;

    const result = await webhookService.listCalls(organizationId, req.params.id, { page, limit });
    return paginated(res, result.calls, result.total, result.page, result.limit, 'Webhook calls retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listWebhooks,
  createWebhook,
  getWebhook,
  updateWebhook,
  deleteWebhook,
  listCalls,
};
