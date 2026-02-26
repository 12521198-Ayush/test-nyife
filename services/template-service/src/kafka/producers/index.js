'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');

const logger = createLogger('template-service:kafka-producer');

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
            source: 'template-service',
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

async function publishTemplateCreated(organizationId, payload) {
  return publishEvent(topics.TEMPLATE_CREATED, organizationId, payload);
}

async function publishTemplateSubmitted(organizationId, payload) {
  return publishEvent(topics.TEMPLATE_SUBMITTED, organizationId, payload);
}

async function publishTemplateApproved(organizationId, payload) {
  return publishEvent(topics.TEMPLATE_APPROVED, organizationId, payload);
}

async function publishTemplateRejected(organizationId, payload) {
  return publishEvent(topics.TEMPLATE_REJECTED, organizationId, payload);
}

module.exports = {
  initProducer,
  publishEvent,
  publishTemplateCreated,
  publishTemplateSubmitted,
  publishTemplateApproved,
  publishTemplateRejected,
};
