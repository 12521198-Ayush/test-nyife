'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const automationService = require('../../services/automation.service');
const workflowService = require('../../services/workflow.service');
const webhookService = require('../../services/webhook.service');
const { publishEvent } = require('../producers/index');
const db = require('../../models');

const logger = createLogger('automation-service:kafka-consumer');

const { Workflow } = db;

const consumer = kafka.consumer({ groupId: 'automation-service-group' });

/**
 * Start Kafka consumers.
 */
async function startConsumers() {
  try {
    await consumer.connect();
    logger.info('Kafka consumer connected');

    await consumer.subscribe({
      topics: [
        topics.WHATSAPP_WEBHOOK_INBOUND,
        topics.CONTACT_CREATED,
        topics.MESSAGE_SENT,
        topics.MESSAGE_DELIVERED,
        topics.MESSAGE_READ,
        topics.CONTACT_UPDATED,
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
            case topics.WHATSAPP_WEBHOOK_INBOUND:
              await handleInboundMessage(payload);
              break;

            case topics.CONTACT_CREATED:
              await handleContactCreated(payload);
              break;

            case topics.MESSAGE_SENT:
            case topics.MESSAGE_DELIVERED:
            case topics.MESSAGE_READ:
              await handleMessageEvent(topic, payload);
              break;

            case topics.CONTACT_UPDATED:
              await handleContactUpdated(payload);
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
 * Handle inbound WhatsApp messages — run automation rules + trigger workflows.
 */
async function handleInboundMessage(payload) {
  const {
    organizationId,
    whatsappAccountId,
    contactPhone,
    contactName,
    contactId,
    messageContent,
    messageType,
    messageId,
  } = payload;

  if (!organizationId || !whatsappAccountId || !messageContent) {
    logger.warn('Inbound message missing required fields', { payload: Object.keys(payload) });
    return;
  }

  // 1. Process automation rules (keyword auto-replies)
  const automationResult = await automationService.processIncomingMessage(
    organizationId,
    whatsappAccountId,
    contactPhone,
    contactName,
    messageContent,
    messageType || 'text',
  );

  if (automationResult) {
    const { responseConfig, ruleId } = automationResult;

    // Publish message to send via message-service
    if (responseConfig.type === 'text' && responseConfig.content) {
      await publishEvent(topics.MESSAGE_SENT, contactId || contactPhone, {
        organizationId,
        whatsappAccountId,
        contactId,
        contactPhone,
        type: 'text',
        content: responseConfig.content,
        automationRuleId: ruleId,
        isAutomated: true,
      });
    } else if (responseConfig.type === 'template' && responseConfig.templateId) {
      await publishEvent(topics.MESSAGE_SENT, contactId || contactPhone, {
        organizationId,
        whatsappAccountId,
        contactId,
        contactPhone,
        type: 'template',
        templateId: responseConfig.templateId,
        templateParams: responseConfig.templateParams || [],
        automationRuleId: ruleId,
        isAutomated: true,
      });
    }
  }

  // 2. Trigger matching workflows (message_received / keyword triggers)
  const workflows = await Workflow.findAll({
    where: {
      organizationId,
      isActive: true,
      triggerType: ['message_received', 'keyword'],
    },
  });

  for (const workflow of workflows) {
    const triggerConfig = workflow.triggerConfig || {};

    if (workflow.triggerType === 'keyword') {
      // Check if message matches keyword trigger
      const keywords = triggerConfig.keywords || [];
      const matched = keywords.some((kw) =>
        messageContent.toLowerCase().includes(kw.toLowerCase()),
      );
      if (!matched) continue;
    }

    // Execute workflow
    try {
      await workflowService.executeWorkflow(workflow.id, contactId, {
        messageContent,
        messageType,
        contactPhone,
        contactName,
        messageId,
        whatsappAccountId,
      }, organizationId);
    } catch (err) {
      logger.error('Failed to trigger workflow', {
        workflowId: workflow.id,
        error: err.message,
      });
    }
  }

  // 3. Dispatch outgoing webhook event
  await webhookService.dispatchEvent(organizationId, 'message.received', {
    messageId,
    contactId,
    contactPhone,
    contactName,
    messageContent,
    messageType,
    whatsappAccountId,
  });
}

/**
 * Handle contact created events — trigger contact_created workflows.
 */
async function handleContactCreated(payload) {
  const { organizationId, contactId, contactPhone, contactName } = payload;

  if (!organizationId || !contactId) {
    logger.warn('Contact created event missing required fields');
    return;
  }

  const workflows = await Workflow.findAll({
    where: {
      organizationId,
      isActive: true,
      triggerType: 'contact_created',
    },
  });

  for (const workflow of workflows) {
    try {
      await workflowService.executeWorkflow(workflow.id, contactId, {
        contactPhone,
        contactName,
        event: 'contact_created',
      }, organizationId);
    } catch (err) {
      logger.error('Failed to trigger workflow on contact created', {
        workflowId: workflow.id,
        error: err.message,
      });
    }
  }

  // Dispatch outgoing webhook
  await webhookService.dispatchEvent(organizationId, 'contact.created', payload);
}

/**
 * Handle message events for outgoing webhooks.
 */
async function handleMessageEvent(topic, payload) {
  const { organizationId } = payload;
  if (!organizationId) return;

  const eventMap = {
    [topics.MESSAGE_SENT]: 'message.sent',
    [topics.MESSAGE_DELIVERED]: 'message.delivered',
    [topics.MESSAGE_READ]: 'message.read',
  };

  const event = eventMap[topic];
  if (event) {
    await webhookService.dispatchEvent(organizationId, event, payload);
  }
}

/**
 * Handle contact updated events — trigger contact_tagged workflows.
 */
async function handleContactUpdated(payload) {
  const { organizationId, contactId, changes } = payload;

  if (!organizationId || !contactId) return;

  // Check if tags were changed
  if (changes?.tags) {
    const workflows = await Workflow.findAll({
      where: {
        organizationId,
        isActive: true,
        triggerType: 'contact_tagged',
      },
    });

    for (const workflow of workflows) {
      const triggerConfig = workflow.triggerConfig || {};
      const requiredTags = triggerConfig.tags || [];

      // Check if any required tag was added
      const newTags = changes.tags.added || [];
      const matched = requiredTags.length === 0 || requiredTags.some((t) => newTags.includes(t));

      if (matched) {
        try {
          await workflowService.executeWorkflow(workflow.id, contactId, {
            tags: changes.tags,
            event: 'contact_tagged',
          }, organizationId);
        } catch (err) {
          logger.error('Failed to trigger workflow on contact tagged', {
            workflowId: workflow.id,
            error: err.message,
          });
        }
      }
    }
  }

  await webhookService.dispatchEvent(organizationId, 'contact.updated', payload);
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

module.exports = { startConsumers, stopConsumers };
