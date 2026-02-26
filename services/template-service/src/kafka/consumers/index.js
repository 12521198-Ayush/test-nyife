'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const templateService = require('../../services/template.service');
const { publishTemplateApproved, publishTemplateRejected } = require('../producers');

const logger = createLogger('template-service:kafka-consumer');

const consumer = kafka.consumer({ groupId: 'template-service-group' });

/**
 * Start Kafka consumers.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    await consumer.subscribe({
      topics: [topics.WHATSAPP_WEBHOOK_TEMPLATE_STATUS],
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
            case topics.WHATSAPP_WEBHOOK_TEMPLATE_STATUS:
              await handleTemplateStatusUpdate(payload);
              break;
            default:
              logger.warn('Unhandled Kafka topic', { topic });
          }
        } catch (err) {
          logger.error('Error processing Kafka message', { topic, key, error: err.message });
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
 * Handle template status update from webhook.
 * Payload: { metaTemplateId, event, messageTemplateId, messageTemplateName, reason, ... }
 */
async function handleTemplateStatusUpdate(payload) {
  const { event, message_template_id, message_template_name, reason } = payload;

  const metaTemplateId = message_template_id || payload.metaTemplateId;
  const status = event || payload.status;

  if (!metaTemplateId) {
    logger.warn('Template status webhook missing metaTemplateId', { payload });
    return;
  }

  const template = await templateService.updateStatusFromWebhook({
    metaTemplateId: String(metaTemplateId),
    status,
    reason,
  });

  if (!template) return;

  // Publish downstream events
  const eventPayload = {
    templateId: template.id,
    metaTemplateId,
    name: template.name,
    organizationId: template.organizationId,
    status: template.status,
  };

  if (template.status === 'approved') {
    await publishTemplateApproved(template.organizationId, eventPayload);
  } else if (template.status === 'rejected') {
    await publishTemplateRejected(template.organizationId, { ...eventPayload, reason });
  }

  logger.info('Template status processed', {
    templateId: template.id,
    status: template.status,
  });
}

/**
 * Graceful shutdown.
 */
async function stopConsumers() {
  try {
    await consumer.disconnect();
    logger.info('Kafka consumer disconnected');
  } catch (err) {
    logger.error('Error disconnecting Kafka consumer', { error: err.message });
  }
}

module.exports = { startConsumers, stopConsumers };
