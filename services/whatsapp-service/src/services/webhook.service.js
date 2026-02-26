'use strict';

const crypto = require('crypto');
const { createLogger } = require('../../../../shared');
const {
  publishWebhookInbound,
  publishWebhookStatus,
  publishWebhookTemplateStatus,
} = require('../kafka/producers');

const logger = createLogger('whatsapp-service:webhook-service');

/**
 * Verify X-Hub-Signature-256 from Meta webhook payload.
 * @param {Buffer} rawBody - Raw request body
 * @param {string} signature - X-Hub-Signature-256 header value
 * @param {string} appSecret - Meta app secret
 * @returns {boolean}
 */
function verifySignature(rawBody, signature, appSecret) {
  if (!signature || !appSecret) {
    logger.warn('Missing signature or app secret for webhook verification');
    return false;
  }

  const expectedSignature = 'sha256=' + crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature),
    );
  } catch (err) {
    logger.error('Signature verification failed', { error: err.message });
    return false;
  }
}

/**
 * Parse the Meta webhook payload into structured events.
 * @param {Object} payload - Parsed JSON payload from Meta
 * @returns {Array<Object>} Array of parsed events
 */
function parseWebhookPayload(payload) {
  const events = [];

  if (!payload?.entry) return events;

  for (const entry of payload.entry) {
    const wabaId = entry.id;

    if (!entry.changes) continue;

    for (const change of entry.changes) {
      const { field, value } = change;

      if (field === 'messages') {
        // Message events
        if (value?.messages) {
          for (const message of value.messages) {
            events.push({
              type: 'message',
              wabaId,
              phoneNumberId: value.metadata?.phone_number_id,
              displayPhoneNumber: value.metadata?.display_phone_number,
              message,
              contact: value.contacts?.find((c) => c.wa_id === message.from),
            });
          }
        }

        // Status events
        if (value?.statuses) {
          for (const status of value.statuses) {
            events.push({
              type: 'status',
              wabaId,
              phoneNumberId: value.metadata?.phone_number_id,
              status,
            });
          }
        }
      } else if (field === 'message_template_status_update') {
        events.push({
          type: 'template_status',
          wabaId,
          templateUpdate: value,
        });
      } else {
        // Other events (account_update, etc.)
        events.push({
          type: field,
          wabaId,
          value,
        });
      }
    }
  }

  return events;
}

/**
 * Route parsed events to appropriate Kafka topics.
 * @param {Array<Object>} events - Parsed webhook events
 */
async function routeToKafka(events) {
  const promises = events.map(async (event) => {
    try {
      switch (event.type) {
        case 'message':
          await publishWebhookInbound(event.wabaId, event);
          break;
        case 'status':
          await publishWebhookStatus(event.wabaId, event);
          break;
        case 'template_status':
          await publishWebhookTemplateStatus(event.wabaId, event);
          break;
        default:
          logger.info('Unhandled webhook event type, publishing to inbound', { type: event.type });
          await publishWebhookInbound(event.wabaId, event);
          break;
      }
    } catch (err) {
      logger.error('Failed to route event to Kafka', {
        type: event.type,
        wabaId: event.wabaId,
        error: err.message,
      });
    }
  });

  await Promise.allSettled(promises);
}

module.exports = {
  verifySignature,
  parseWebhookPayload,
  routeToKafka,
};
