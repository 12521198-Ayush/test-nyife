'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const messageService = require('../../services/message.service');
const { publishEvent } = require('../producers');

const logger = createLogger('message-service:kafka-consumer');

const consumer = kafka.consumer({ groupId: 'message-service-group' });

let io = null;

/**
 * Set Socket.IO instance for emitting real-time events.
 */
function setSocketIO(socketIO) {
  io = socketIO;
}

/**
 * Start all Kafka consumers.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    await consumer.subscribe({
      topics: [
        topics.CAMPAIGN_MESSAGES_SEND,
        topics.WHATSAPP_WEBHOOK_INBOUND,
        topics.WHATSAPP_WEBHOOK_STATUS,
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
            case topics.CAMPAIGN_MESSAGES_SEND:
              await handleCampaignMessagesSend(payload);
              break;

            case topics.WHATSAPP_WEBHOOK_INBOUND:
              await handleWebhookInbound(payload);
              break;

            case topics.WHATSAPP_WEBHOOK_STATUS:
              await handleWebhookStatus(payload);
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

// ─── Campaign batch send ───────────────────────────────────────────────────

/**
 * Handle campaign.messages.send topic.
 * Payload: { campaignId, organizationId, userId, whatsappAccountId, templateName, templateLanguage, templateParams, recipients: [{ contactId, phone, name }] }
 */
async function handleCampaignMessagesSend(payload) {
  const {
    campaignId,
    organizationId,
    userId,
    whatsappAccountId,
    templateName,
    templateLanguage,
    templateParams,
    recipients,
  } = payload;

  if (!recipients || !Array.isArray(recipients)) {
    logger.warn('campaign.messages.send: no recipients array', { campaignId });
    return;
  }

  logger.info('Processing campaign batch', {
    campaignId,
    recipientCount: recipients.length,
  });

  for (const recipient of recipients) {
    const { contactId, phone, name } = recipient;
    let status = 'sent';
    let messageId = null;
    let errorMessage = null;

    try {
      const message = await messageService.sendMessage(organizationId, userId, {
        whatsappAccountId,
        contactId,
        to: phone,
        messageType: 'template',
        templateName,
        templateLanguage: templateLanguage || 'en_US',
        templateParams: templateParams || [],
        campaignId,
      });

      messageId = message.id;
      logger.info('Campaign message sent', { campaignId, contactId, messageId });
    } catch (err) {
      status = 'failed';
      errorMessage = err.response?.data?.error?.message || err.message;
      logger.error('Campaign message failed', {
        campaignId,
        contactId,
        error: errorMessage,
      });
    }

    // Publish individual campaign message status
    await publishEvent(topics.CAMPAIGN_MESSAGE_STATUS, organizationId, {
      campaignId,
      organizationId,
      contactId,
      phone,
      contactName: name,
      messageId,
      status,
      errorMessage,
    });
  }

  logger.info('Campaign batch processing complete', {
    campaignId,
    recipientCount: recipients.length,
  });
}

// ─── Inbound webhook ───────────────────────────────────────────────────────

/**
 * Handle whatsapp.webhook.inbound topic.
 * Payload is the parsed webhook data from whatsapp-service.
 */
async function handleWebhookInbound(payload) {
  const message = await messageService.processInboundMessage(payload);

  // Emit new inbound message via Socket.IO
  if (io && message) {
    io.to(`org:${message.organizationId}`).emit('new_message', {
      messageId: message.id,
      organizationId: message.organizationId,
      contactId: message.contactId,
      conversationId: message.conversationId,
      direction: 'inbound',
      messageType: message.messageType,
      content: message.content,
      status: message.status,
      waMessageId: message.waMessageId,
      createdAt: message.createdAt,
    });
  }
}

// ─── Status webhook ────────────────────────────────────────────────────────

/**
 * Handle whatsapp.webhook.status topic.
 * Payload: { waMessageId, status, timestamp, errors? }
 */
async function handleWebhookStatus(payload) {
  const { waMessageId, status, timestamp } = payload;

  const message = await messageService.updateMessageStatus(waMessageId, status, timestamp);

  // Emit status update via Socket.IO
  if (io && message) {
    io.to(`org:${message.organizationId}`).emit('message_status_updated', {
      messageId: message.id,
      waMessageId: message.waMessageId,
      status: message.status,
      conversationId: message.conversationId,
      contactId: message.contactId,
    });
  }
}

/**
 * Stop consumer gracefully.
 */
async function stopConsumers() {
  try {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  } catch (err) {
    logger.error('Error disconnecting Kafka consumer', { error: err.message });
  }
}

module.exports = { startConsumers, stopConsumers, setSocketIO };
