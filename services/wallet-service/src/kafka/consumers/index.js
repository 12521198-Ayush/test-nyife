'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger } = require('../../../../../shared');
const topics = require('../../../../../shared/kafka/topics');
const WalletService = require('../../services/wallet.service');

const logger = createLogger('wallet-service:kafka-consumer');

let consumer = null;

/**
 * Start the Kafka consumer for wallet-service.
 * Listens to:
 *   - message.sent → debit per-message cost from user wallet
 *   - payment.completed → credit wallet for recharge payments
 */
async function startConsumer(models, io) {
  consumer = kafka.consumer({ groupId: 'wallet-service-group' });
  await consumer.connect();
  logger.info('Kafka consumer connected');

  await consumer.subscribe({ topic: topics.MESSAGE_SENT, fromBeginning: false });
  await consumer.subscribe({ topic: topics.PAYMENT_COMPLETED, fromBeginning: false });

  const walletService = new WalletService(models, io);

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        const payload = JSON.parse(message.value.toString());
        logger.info('Kafka message received', { topic, key: message.key?.toString() });

        switch (topic) {
          case topics.MESSAGE_SENT:
            await handleMessageSent(walletService, payload);
            break;

          case topics.PAYMENT_COMPLETED:
            await handlePaymentCompleted(walletService, payload);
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
 * Handle message.sent event — debit per-message cost from wallet.
 */
async function handleMessageSent(walletService, payload) {
  const { userId, messageId, messageCategory, cost } = payload;

  if (!cost || cost <= 0) {
    logger.debug('Message has no cost, skipping wallet debit', { messageId });
    return;
  }

  try {
    await walletService.debit(
      userId,
      cost,
      `Message charge: ${messageCategory || 'standard'}`,
      'message',
      messageId,
    );

    logger.info('Wallet debited for message', { userId, messageId, cost });
  } catch (err) {
    logger.error('Failed to debit wallet for message', {
      userId,
      messageId,
      error: err.message,
    });
  }
}

/**
 * Handle payment.completed event for wallet recharge.
 */
async function handlePaymentCompleted(walletService, payload) {
  const { purpose, referenceId, userId, amount } = payload;

  if (purpose !== 'wallet_recharge') {
    logger.debug('Payment completed is not for wallet recharge, skipping', { purpose });
    return;
  }

  try {
    await walletService.credit(
      userId,
      amount,
      'Wallet recharge',
      'recharge',
      referenceId,
    );

    logger.info('Wallet credited for recharge', { userId, amount, referenceId });
  } catch (err) {
    logger.error('Failed to credit wallet for recharge', {
      userId,
      referenceId,
      error: err.message,
    });
  }
}

async function stopConsumer() {
  if (consumer) {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  }
}

module.exports = { startConsumer, stopConsumer };
