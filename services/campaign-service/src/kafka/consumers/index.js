'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const db = require('../../models');

const logger = createLogger('campaign-service:kafka-consumer');

const { Campaign, CampaignRecipient, CampaignAnalytics, sequelize } = db;

const consumer = kafka.consumer({ groupId: 'campaign-service-group' });

let io = null;

/**
 * Set Socket.IO instance for emitting real-time events.
 */
function setSocketIO(socketIO) {
  io = socketIO;
}

/**
 * Start Kafka consumers.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    await consumer.subscribe({
      topics: [topics.CAMPAIGN_MESSAGE_STATUS],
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
            case topics.CAMPAIGN_MESSAGE_STATUS:
              await handleCampaignMessageStatus(payload);
              break;
            default:
              logger.warn('Unhandled Kafka topic', { topic });
          }
        } catch (err) {
          logger.error('Error processing Kafka message', { topic, key, error: err.message, stack: err.stack });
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
 * Handle campaign message status updates.
 * Payload: { campaignId, recipientId, waMessageId, status, errorMessage, sentAt, deliveredAt, readAt, failedAt }
 */
async function handleCampaignMessageStatus(payload) {
  const {
    campaignId,
    recipientId,
    waMessageId,
    status,
    errorMessage,
  } = payload;

  if (!campaignId || !recipientId) {
    logger.warn('Campaign message status missing required fields', { payload });
    return;
  }

  // Update recipient status
  const recipientUpdate = { status };

  if (waMessageId) recipientUpdate.waMessageId = waMessageId;
  if (errorMessage) recipientUpdate.errorMessage = errorMessage;

  const now = new Date();
  switch (status) {
    case 'sent':
      recipientUpdate.sentAt = payload.sentAt || now;
      break;
    case 'delivered':
      recipientUpdate.deliveredAt = payload.deliveredAt || now;
      break;
    case 'read':
      recipientUpdate.readAt = payload.readAt || now;
      break;
    case 'failed':
      recipientUpdate.failedAt = payload.failedAt || now;
      break;
    default:
      break;
  }

  await CampaignRecipient.update(recipientUpdate, {
    where: { id: recipientId, campaignId },
  });

  // Atomically increment campaign counts
  const countField = getCountField(status);
  if (countField) {
    await Campaign.update(
      { [countField]: sequelize.literal(`${toSnakeCase(countField)} + 1`) },
      { where: { id: campaignId } },
    );
  }

  // Update analytics
  await updateAnalytics(campaignId);

  // Reload campaign for progress emit
  const campaign = await Campaign.findByPk(campaignId);

  if (!campaign) return;

  // Emit Socket.IO progress event
  if (io) {
    io.to(`user:${campaign.userId}`).emit('campaign_progress', {
      campaignId: campaign.id,
      name: campaign.name,
      status: campaign.status,
      totalRecipients: campaign.totalRecipients,
      sentCount: campaign.sentCount,
      deliveredCount: campaign.deliveredCount,
      readCount: campaign.readCount,
      failedCount: campaign.failedCount,
      progress: campaign.totalRecipients > 0
        ? Math.round(((campaign.sentCount + campaign.failedCount) / campaign.totalRecipients) * 100)
        : 0,
    });
  }

  // Check if campaign is complete
  const processedCount = campaign.sentCount + campaign.failedCount;
  if (processedCount >= campaign.totalRecipients && campaign.status === 'processing') {
    await campaign.update({
      status: 'completed',
      completedAt: new Date(),
    });

    logger.info('Campaign completed', { campaignId });

    if (io) {
      io.to(`user:${campaign.userId}`).emit('campaign_completed', {
        campaignId: campaign.id,
        name: campaign.name,
        totalRecipients: campaign.totalRecipients,
        sentCount: campaign.sentCount,
        deliveredCount: campaign.deliveredCount,
        readCount: campaign.readCount,
        failedCount: campaign.failedCount,
      });
    }
  }
}

/**
 * Get the count field name for a given status.
 */
function getCountField(status) {
  const map = {
    sent: 'sentCount',
    delivered: 'deliveredCount',
    read: 'readCount',
    failed: 'failedCount',
  };
  return map[status] || null;
}

/**
 * Convert camelCase to snake_case.
 */
function toSnakeCase(str) {
  return str.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

/**
 * Update campaign analytics rates.
 */
async function updateAnalytics(campaignId) {
  try {
    const campaign = await Campaign.findByPk(campaignId);
    if (!campaign || campaign.totalRecipients === 0) return;

    const total = campaign.totalRecipients;
    const deliveryRate = total > 0 ? ((campaign.deliveredCount / total) * 100).toFixed(2) : 0;
    const readRate = total > 0 ? ((campaign.readCount / total) * 100).toFixed(2) : 0;
    const failureRate = total > 0 ? ((campaign.failedCount / total) * 100).toFixed(2) : 0;

    await CampaignAnalytics.upsert({
      campaignId,
      deliveryRate,
      readRate,
      failureRate,
      costTotal: campaign.costAmount,
    });
  } catch (err) {
    logger.error('Failed to update analytics', { campaignId, error: err.message });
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

module.exports = { startConsumers, stopConsumers, setSocketIO };
