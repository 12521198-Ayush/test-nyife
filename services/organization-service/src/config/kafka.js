'use strict';

const { Kafka } = require('kafkajs');
const { createLogger } = require('../../../../shared');

const logger = createLogger('organization-service:kafka');

const brokers = (process.env.KAFKA_BROKERS || 'localhost:9092').split(',');

const kafka = new Kafka({
  clientId: 'organization-service',
  brokers,
  retry: {
    initialRetryTime: 300,
    retries: 10,
  },
  logLevel: 1, // ERROR
});

const producer = kafka.producer({
  allowAutoTopicCreation: true,
  transactionTimeout: 30000,
});

async function connectProducer() {
  try {
    await producer.connect();
    logger.info('Kafka producer connected', { brokers });
  } catch (err) {
    logger.error('Kafka producer connection failed', { error: err.message });
    throw err;
  }
}

module.exports = { kafka, producer, connectProducer };
