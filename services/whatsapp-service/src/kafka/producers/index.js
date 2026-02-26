'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');

const logger = createLogger('whatsapp-service:kafka-producer');

let isConnected = false;

/**
 * Initialise the Kafka producer (idempotent).
 */
async function initProducer() {
  if (isConnected) return;
  await connectProducer();
  isConnected = true;
}

/**
 * Publish an event to a Kafka topic.
 * @param {string} topic  – Kafka topic name
 * @param {string} key    – Partition key
 * @param {Object} payload – Event payload
 */
async function publishEvent(topic, key, payload) {
  try {
    await producer.send({
      topic,
      messages: [
        {
          key: String(key),
          value: JSON.stringify({
            ...payload,
            timestamp: new Date().toISOString(),
            source: 'whatsapp-service',
          }),
        },
      ],
    });
    logger.info('Kafka event published', { topic, key });
  } catch (err) {
    logger.error('Failed to publish Kafka event', { topic, key, error: err.message });
  }
}

// ─── Convenience publishers ─────────────────────────────────────────────────

async function publishWebhookInbound(wabaId, payload) {
  return publishEvent(topics.WHATSAPP_WEBHOOK_INBOUND, wabaId, payload);
}

async function publishWebhookStatus(wabaId, payload) {
  return publishEvent(topics.WHATSAPP_WEBHOOK_STATUS, wabaId, payload);
}

async function publishWebhookTemplateStatus(wabaId, payload) {
  return publishEvent(topics.WHATSAPP_WEBHOOK_TEMPLATE_STATUS, wabaId, payload);
}

async function publishAccountConnected(organizationId, payload) {
  return publishEvent(topics.WHATSAPP_ACCOUNT_CONNECTED, organizationId, payload);
}

async function publishAccountDisconnected(organizationId, payload) {
  return publishEvent(topics.WHATSAPP_ACCOUNT_DISCONNECTED, organizationId, payload);
}

module.exports = {
  initProducer,
  publishEvent,
  publishWebhookInbound,
  publishWebhookStatus,
  publishWebhookTemplateStatus,
  publishAccountConnected,
  publishAccountDisconnected,
};
