'use strict';

const crypto = require('crypto');
const { Op } = require('sequelize');
const axios = require('axios');
const { createLogger, NotFoundError } = require('../../../../shared');
const db = require('../models');

const logger = createLogger('automation-service:webhook');
const { OutgoingWebhook, WebhookCall, sequelize } = db;

// ─── CRUD ──────────────────────────────────────────────────────────────────

async function createWebhook(organizationId, data) {
  const webhook = await OutgoingWebhook.create({
    ...data,
    organizationId,
  });

  logger.info('Outgoing webhook created', { webhookId: webhook.id, organizationId });
  return webhook;
}

async function listWebhooks(organizationId, { page = 1, limit = 20, search, isActive }) {
  const where = { organizationId };

  if (isActive !== null && isActive !== undefined) {
    where.isActive = isActive === 'true' || isActive === true;
  }
  if (search) {
    where.name = { [Op.like]: `%${search}%` };
  }

  const offset = (page - 1) * limit;
  const { count, rows } = await OutgoingWebhook.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { webhooks: rows, total: count, page: Number(page), limit: Number(limit) };
}

async function getWebhook(organizationId, webhookId) {
  const webhook = await OutgoingWebhook.findOne({
    where: { id: webhookId, organizationId },
  });

  if (!webhook) throw new NotFoundError('Outgoing webhook not found');
  return webhook;
}

async function updateWebhook(organizationId, webhookId, data) {
  const webhook = await getWebhook(organizationId, webhookId);
  await webhook.update(data);

  logger.info('Outgoing webhook updated', { webhookId, organizationId });
  return webhook;
}

async function deleteWebhook(organizationId, webhookId) {
  const webhook = await getWebhook(organizationId, webhookId);
  await webhook.destroy();

  logger.info('Outgoing webhook deleted', { webhookId, organizationId });
}

async function listCalls(organizationId, webhookId, { page = 1, limit = 20 }) {
  // Verify ownership
  await getWebhook(organizationId, webhookId);

  const offset = (page - 1) * limit;
  const { count, rows } = await WebhookCall.findAndCountAll({
    where: { webhookId },
    order: [['createdAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { calls: rows, total: count, page: Number(page), limit: Number(limit) };
}

// ─── Dispatch ──────────────────────────────────────────────────────────────

/**
 * Dispatch an event to all matching outgoing webhooks for an organization.
 */
async function dispatchEvent(organizationId, event, payload) {
  const webhooks = await OutgoingWebhook.findAll({
    where: {
      organizationId,
      isActive: true,
    },
  });

  // Filter webhooks that subscribe to this event
  const matching = webhooks.filter((wh) => {
    const events = wh.events || [];
    return events.includes(event) || events.includes('*');
  });

  if (matching.length === 0) return;

  logger.info('Dispatching webhook event', { event, webhookCount: matching.length, organizationId });

  const promises = matching.map((webhook) => callWebhook(webhook, event, payload));
  await Promise.allSettled(promises);
}

/**
 * Call a single outgoing webhook.
 */
async function callWebhook(webhook, event, payload) {
  const startTime = Date.now();
  const body = {
    event,
    timestamp: new Date().toISOString(),
    data: payload,
  };

  // Build headers
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': 'Nyife-Webhook/1.0',
    'X-Webhook-Event': event,
    ...webhook.headers,
  };

  // HMAC signature if secret key is set
  if (webhook.secretKey) {
    const signature = crypto
      .createHmac('sha256', webhook.secretKey)
      .update(JSON.stringify(body))
      .digest('hex');
    headers['X-Webhook-Signature'] = `sha256=${signature}`;
  }

  let responseStatus = null;
  let responseBody = null;
  let success = false;
  let errorMessage = null;

  try {
    const response = await axios({
      url: webhook.url,
      method: webhook.method.toLowerCase(),
      headers,
      data: body,
      timeout: 15000,
      maxContentLength: 1024 * 1024, // 1MB
    });

    responseStatus = response.status;
    responseBody = typeof response.data === 'string'
      ? response.data.substring(0, 5000)
      : JSON.stringify(response.data).substring(0, 5000);
    success = response.status >= 200 && response.status < 300;
  } catch (err) {
    responseStatus = err.response?.status || null;
    responseBody = err.response?.data
      ? JSON.stringify(err.response.data).substring(0, 5000)
      : null;
    errorMessage = err.message;
    success = false;
  }

  const duration = Date.now() - startTime;

  // Log the call
  await WebhookCall.create({
    webhookId: webhook.id,
    event,
    requestBody: body,
    responseStatus,
    responseBody,
    success,
    errorMessage,
    duration,
  });

  // Update counters
  const updateField = success ? 'successCount' : 'failureCount';
  const snakeField = success ? 'success_count' : 'failure_count';
  await OutgoingWebhook.update(
    {
      [updateField]: sequelize.literal(`${snakeField} + 1`),
      lastCalledAt: new Date(),
    },
    { where: { id: webhook.id } },
  );

  if (!success) {
    logger.warn('Webhook call failed', {
      webhookId: webhook.id,
      event,
      status: responseStatus,
      error: errorMessage,
    });
  }
}

module.exports = {
  createWebhook,
  listWebhooks,
  getWebhook,
  updateWebhook,
  deleteWebhook,
  listCalls,
  dispatchEvent,
};
