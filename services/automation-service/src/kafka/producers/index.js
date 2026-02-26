'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');

const logger = createLogger('automation-service:kafka-producer');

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
            source: 'automation-service',
          }),
        },
      ],
    });
    logger.info('Kafka event published', { topic, key });
  } catch (err) {
    logger.error('Failed to publish Kafka event', { topic, key, error: err.message });
  }
}

module.exports = {
  initProducer,
  publishEvent,
};
