'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const { incrementCounter } = require('../../services/aggregation.service');
const { todayUTC, currentHourUTC } = require('../../utils/dateUtils');

const logger = createLogger('analytics-service:kafka-consumer');

const consumer = kafka.consumer({
  groupId: 'analytics-service-group',
  sessionTimeout: 30000,
  heartbeatInterval: 3000,
});

/**
 * Start all Kafka consumers for analytics metrics ingestion.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    // Subscribe to all relevant topics
    const subscribeTopics = [
      topics.MESSAGE_SENT,
      topics.MESSAGE_DELIVERED,
      topics.MESSAGE_READ,
      topics.MESSAGE_FAILED,
      topics.WHATSAPP_WEBHOOK_INBOUND,
      topics.CONTACT_CREATED,
      topics.CAMPAIGN_MESSAGE_STATUS,
      topics.WALLET_TRANSACTION_CREATED,
    ].filter(Boolean);

    for (const topic of subscribeTopics) {
      await consumer.subscribe({ topic, fromBeginning: false });
      logger.info('Subscribed to topic', { topic });
    }

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        try {
          const payload = JSON.parse(message.value.toString());
          const date = todayUTC();
          const hour = currentHourUTC();

          logger.debug('Kafka message received', { topic, key: message.key?.toString() });

          switch (topic) {
            case topics.MESSAGE_SENT: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'messages.sent', date, hour);
              }
              break;
            }

            case topics.MESSAGE_DELIVERED: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'messages.delivered', date, hour);
              }
              break;
            }

            case topics.MESSAGE_READ: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'messages.read', date, hour);
              }
              break;
            }

            case topics.MESSAGE_FAILED: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'messages.failed', date, hour);
              }
              break;
            }

            case topics.WHATSAPP_WEBHOOK_INBOUND: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'messages.received', date, hour);
              }
              break;
            }

            case topics.CONTACT_CREATED: {
              if (payload.organizationId) {
                await incrementCounter(payload.organizationId, 'contacts.new', date, hour);
              }
              break;
            }

            case topics.CAMPAIGN_MESSAGE_STATUS: {
              if (payload.organizationId && payload.status === 'completed') {
                await incrementCounter(payload.organizationId, 'campaigns.completed', date, hour);
              }
              break;
            }

            case topics.WALLET_TRANSACTION_CREATED: {
              if (payload.organizationId) {
                const transactionType = payload.type || payload.transactionType;
                if (transactionType === 'debit') {
                  const amount = Number(payload.amount) || 1;
                  await incrementCounter(payload.organizationId, 'wallet.spent', date, hour, amount);
                } else if (transactionType === 'credit') {
                  const amount = Number(payload.amount) || 1;
                  await incrementCounter(payload.organizationId, 'wallet.recharged', date, hour, amount);
                }
              }
              break;
            }

            default:
              logger.debug('Unhandled topic', { topic });
          }
        } catch (err) {
          logger.error('Error processing Kafka message', {
            topic,
            error: err.message,
            stack: err.stack,
          });
        }
      },
    });

    logger.info('Kafka consumers started');
  } catch (err) {
    logger.error('Failed to start Kafka consumers', { error: err.message });
    throw err;
  }
}

/**
 * Stop consumers gracefully.
 */
async function stopConsumers() {
  try {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  } catch (err) {
    logger.error('Error stopping Kafka consumer', { error: err.message });
  }
}

module.exports = { startConsumers, stopConsumers };
