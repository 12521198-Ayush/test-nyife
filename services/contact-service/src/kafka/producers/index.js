'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');

const logger = createLogger('contact-service:kafka-producer');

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
            source: 'contact-service',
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

async function publishContactCreated(organizationId, payload) {
  return publishEvent(topics.CONTACT_CREATED, organizationId, payload);
}

async function publishContactUpdated(organizationId, payload) {
  return publishEvent(topics.CONTACT_UPDATED, organizationId, payload);
}

async function publishContactDeleted(organizationId, payload) {
  return publishEvent(topics.CONTACT_DELETED, organizationId, payload);
}

async function publishContactsImported(organizationId, payload) {
  return publishEvent(topics.CONTACTS_IMPORTED, organizationId, payload);
}

module.exports = {
  initProducer,
  publishEvent,
  publishContactCreated,
  publishContactUpdated,
  publishContactDeleted,
  publishContactsImported,
};
