'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger } = require('../../../../../shared');
const topics = require('../../../../../shared/kafka/topics');
const SubscriptionService = require('../../services/subscription.service');
const { publishEvent } = require('../producers');

const logger = createLogger('subscription-service:kafka-consumer');

let consumer = null;

/**
 * Start the Kafka consumer for subscription-service.
 * Listens to:
 *   - payment.completed → activate subscription
 */
async function startConsumer(models) {
  consumer = kafka.consumer({ groupId: 'subscription-service-group' });
  await consumer.connect();
  logger.info('Kafka consumer connected');

  // Subscribe to relevant topics
  await consumer.subscribe({ topic: topics.PAYMENT_COMPLETED, fromBeginning: false });

  const subscriptionService = new SubscriptionService(models);

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const payload = JSON.parse(message.value.toString());
        logger.info('Kafka message received', { topic, key: message.key?.toString() });

        switch (topic) {
          case topics.PAYMENT_COMPLETED:
            await handlePaymentCompleted(subscriptionService, payload);
            break;

          default:
            logger.warn('Unhandled Kafka topic', { topic });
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
}

/**
 * Handle payment.completed event.
 * Activates the subscription if the payment purpose is 'subscription'.
 */
async function handlePaymentCompleted(subscriptionService, payload) {
  const { purpose, referenceId, paymentId } = payload;

  if (purpose !== 'subscription') {
    logger.debug('Payment completed is not for subscription, skipping', { purpose });
    return;
  }

  logger.info('Processing payment.completed for subscription', { referenceId, paymentId });

  try {
    const subscription = await subscriptionService.activateSubscription(referenceId);

    // Publish subscription.purchased event
    await publishEvent(topics.SUBSCRIPTION_PURCHASED, subscription.userId, {
      subscriptionId: subscription.id,
      userId: subscription.userId,
      organizationId: subscription.organizationId,
      planId: subscription.planId,
      status: subscription.status,
      startDate: subscription.startDate,
      endDate: subscription.endDate,
    });

    logger.info('Subscription activated via payment.completed', {
      subscriptionId: subscription.id,
    });
  } catch (err) {
    logger.error('Failed to activate subscription from payment', {
      referenceId,
      error: err.message,
    });
  }
}

/**
 * Disconnect the consumer gracefully.
 */
async function stopConsumer() {
  if (consumer) {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  }
}

module.exports = { startConsumer, stopConsumer };
