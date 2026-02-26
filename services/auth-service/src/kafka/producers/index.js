'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger } = require('../../../../../shared');

const logger = createLogger('auth-service:kafka-producer');

let isConnected = false;

/**
 * Initialise the Kafka producer (idempotent – safe to call multiple times).
 */
async function initProducer() {
  if (isConnected) return;
  await connectProducer();
  isConnected = true;
}

/**
 * Publish an event to a Kafka topic.
 * @param {string} topic  – Kafka topic name (from shared/kafka/topics.js)
 * @param {string} key    – Partition key (e.g. userId)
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
            source: 'auth-service',
          }),
        },
      ],
    });
    logger.info('Kafka event published', { topic, key });
  } catch (err) {
    logger.error('Failed to publish Kafka event', { topic, key, error: err.message });
    // Don't throw – fire-and-forget for non-critical events
  }
}

module.exports = { initProducer, publishEvent };
