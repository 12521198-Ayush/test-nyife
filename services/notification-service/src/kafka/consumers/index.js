'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const notificationService = require('../../services/notification.service');
const emailService = require('../../services/email.service');

const logger = createLogger('notification-service:kafka-consumer');

const consumer = kafka.consumer({ groupId: 'notification-service-group' });

let io = null;

/**
 * Set Socket.IO instance for emitting real-time events.
 */
function setSocketIO(socketIO) {
  io = socketIO;
  notificationService.setSocketIO(socketIO);
}

/**
 * Start Kafka consumers.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    await consumer.subscribe({
      topics: [
        topics.NOTIFICATION_DISPATCH,
        topics.EMAIL_DISPATCH,
        topics.PAYMENT_COMPLETED,
        topics.SUBSCRIPTION_PURCHASED,
        topics.TICKET_REPLIED,
      ],
      fromBeginning: false,
    });

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const key = message.key?.toString();
        let payload;

        try {
          payload = JSON.parse(message.value.toString());
        } catch (err) {
          logger.error('Failed to parse Kafka message', { topic, error: err.message });
          return;
        }

        logger.info('Kafka message received', { topic, key, partition });

        try {
          switch (topic) {
            case topics.NOTIFICATION_DISPATCH:
              await handleNotificationDispatch(payload);
              break;
            case topics.EMAIL_DISPATCH:
              await handleEmailDispatch(payload);
              break;
            case topics.PAYMENT_COMPLETED:
              await handlePaymentCompleted(payload);
              break;
            case topics.SUBSCRIPTION_PURCHASED:
              await handleSubscriptionPurchased(payload);
              break;
            case topics.TICKET_REPLIED:
              await handleTicketReplied(payload);
              break;
            default:
              logger.warn('Unhandled Kafka topic', { topic });
          }
        } catch (err) {
          logger.error('Error processing Kafka message', {
            topic,
            key,
            error: err.message,
            stack: err.stack,
          });
        }
      },
    });

    logger.info('Kafka consumers running');
  } catch (err) {
    logger.error('Failed to start Kafka consumers', { error: err.message });
    throw err;
  }
}

/**
 * Stop Kafka consumers.
 */
async function stopConsumers() {
  try {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  } catch (err) {
    logger.error('Error disconnecting Kafka consumer', { error: err.message });
  }
}

// ─── Handlers ──────────────────────────────────────────────────────────────

/**
 * Handle notification.dispatch — create an in-app notification.
 */
async function handleNotificationDispatch(payload) {
  const { userId, type, category, title, content, metadata, organizationId } = payload;

  if (!userId || !title || !content) {
    logger.warn('NOTIFICATION_DISPATCH missing required fields', { payload });
    return;
  }

  await notificationService.createNotification(userId, {
    type,
    category,
    title,
    content,
    metadata,
    organizationId,
  });

  logger.info('Notification dispatched', { userId, category });
}

/**
 * Handle email.dispatch — queue an email for sending.
 */
async function handleEmailDispatch(payload) {
  const { to, subject, template, data, scheduledAt } = payload;

  if (!to || !subject || !template) {
    logger.warn('EMAIL_DISPATCH missing required fields', { payload });
    return;
  }

  await emailService.queueEmail(to, subject, template, data || {}, scheduledAt || null);

  logger.info('Email dispatch queued', { to, template });
}

/**
 * Handle payment.completed — create payment success notification + queue receipt email.
 */
async function handlePaymentCompleted(payload) {
  const {
    userId,
    userEmail,
    userName,
    amount,
    currency,
    planName,
    transactionId,
    organizationId,
  } = payload;

  if (!userId) {
    logger.warn('PAYMENT_COMPLETED missing userId', { payload });
    return;
  }

  // Create in-app notification
  await notificationService.createNotification(userId, {
    type: 'success',
    category: 'payment',
    title: 'Payment Successful',
    content: `Your payment of ${currency || 'NGN'} ${amount} for ${planName || 'subscription'} has been processed successfully.`,
    metadata: {
      entityType: 'payment',
      entityId: transactionId,
      actionUrl: '/billing',
    },
    organizationId,
  });

  // Queue receipt email
  if (userEmail) {
    await emailService.queueEmail(
      userEmail,
      'Payment Successful — Nyife',
      'payment_success',
      {
        name: userName || 'there',
        amount,
        currency: currency || 'NGN',
        planName: planName || 'Subscription',
        date: new Date().toUTCString(),
        transactionId: transactionId || 'N/A',
      },
    );
  }

  logger.info('Payment completed notification processed', { userId, amount });
}

/**
 * Handle subscription.purchased — create subscription notification + queue welcome email.
 */
async function handleSubscriptionPurchased(payload) {
  const {
    userId,
    userEmail,
    userName,
    planName,
    organizationId,
  } = payload;

  if (!userId) {
    logger.warn('SUBSCRIPTION_PURCHASED missing userId', { payload });
    return;
  }

  // Create in-app notification
  await notificationService.createNotification(userId, {
    type: 'success',
    category: 'subscription',
    title: 'Subscription Activated',
    content: `Your ${planName || 'subscription'} plan has been activated. Enjoy all the features!`,
    metadata: {
      entityType: 'subscription',
      actionUrl: '/settings/subscription',
    },
    organizationId,
  });

  // Queue welcome / subscription email
  if (userEmail) {
    await emailService.queueEmail(
      userEmail,
      `Welcome to ${planName || 'Nyife'} — Nyife`,
      'welcome',
      {
        name: userName || 'there',
        planName: planName || 'Nyife',
      },
    );
  }

  logger.info('Subscription purchased notification processed', { userId, planName });
}

/**
 * Handle ticket.replied — create support notification.
 */
async function handleTicketReplied(payload) {
  const {
    userId,
    ticketId,
    ticketSubject,
    replierName,
    organizationId,
  } = payload;

  if (!userId || !ticketId) {
    logger.warn('TICKET_REPLIED missing required fields', { payload });
    return;
  }

  await notificationService.createNotification(userId, {
    type: 'info',
    category: 'support',
    title: 'New Reply on Support Ticket',
    content: `${replierName || 'Support'} replied to your ticket "${ticketSubject || ticketId}".`,
    metadata: {
      entityType: 'ticket',
      entityId: ticketId,
      actionUrl: `/support/tickets/${ticketId}`,
    },
    organizationId,
  });

  logger.info('Ticket replied notification processed', { userId, ticketId });
}

module.exports = {
  startConsumers,
  stopConsumers,
  setSocketIO,
};
