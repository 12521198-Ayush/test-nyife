'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger } = require('../../../../../shared');

const logger = createLogger('wallet-service:kafka-producer');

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
            source: 'wallet-service',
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
