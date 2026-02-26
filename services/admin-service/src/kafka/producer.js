'use strict';

const { producer, connectProducer } = require('../config/kafkaClient');
const { createLogger } = require('../../../../shared');

const logger = createLogger('admin-service:kafka-producer');

let isConnected = false;

async function initProducer() {
  if (isConnected) return;
  await connectProducer();
  isConnected = true;
}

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
            source: 'admin-service',
          }),
        },
      ],
    });
    logger.info('Kafka event published', { topic, key });
  } catch (err) {
    logger.error('Failed to publish Kafka event', { topic, key, error: err.message });
  }
}

module.exports = { initProducer, publishEvent };
