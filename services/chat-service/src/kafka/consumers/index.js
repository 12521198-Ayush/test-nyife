'use strict';

const { kafka } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');
const conversationService = require('../../services/conversation.service');

const logger = createLogger('chat-service:kafka-consumer');

const consumer = kafka.consumer({ groupId: 'chat-service-group' });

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
      topics: [
        topics.MESSAGE_SENT,
        topics.WHATSAPP_WEBHOOK_INBOUND,
        topics.MESSAGE_DELIVERED,
        topics.MESSAGE_READ,
        topics.MESSAGE_FAILED,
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
            case topics.MESSAGE_SENT:
              await handleMessageSent(payload);
              break;
            case topics.WHATSAPP_WEBHOOK_INBOUND:
              await handleInboundMessage(payload);
              break;
            case topics.MESSAGE_DELIVERED:
            case topics.MESSAGE_READ:
            case topics.MESSAGE_FAILED:
              await handleMessageStatus(topic, payload);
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
 * Handle outbound message sent event.
 * - Get or create conversation
 * - Update last message
 * - Reset unread (outbound means agent replied)
 */
async function handleMessageSent(payload) {
  const {
    organizationId,
    contactId,
    whatsappAccountId,
    contactPhone,
    contactName,
    content,
    messageId,
  } = payload;

  if (!organizationId || !contactId || !whatsappAccountId) {
    logger.warn('MESSAGE_SENT missing required fields', { payload });
    return;
  }

  const { conversation } = await conversationService.getOrCreateConversation(
    organizationId,
    contactId,
    whatsappAccountId,
    contactPhone || '',
    contactName || contactPhone || '',
  );

  await conversationService.updateLastMessage(conversation.id, content, 'outbound');
  await conversationService.resetUnread(conversation.id);

  // Emit to conversation room
  if (io) {
    io.to(`conversation:${conversation.id}`).emit('new_message', {
      conversationId: conversation.id,
      messageId,
      direction: 'outbound',
      content,
      timestamp: new Date().toISOString(),
    });

    // Broadcast unread count update to org users
    io.to(`org:${organizationId}`).emit('unread_count_updated', {
      conversationId: conversation.id,
      unreadCount: 0,
    });
  }

  logger.info('Outbound message processed for conversation', {
    conversationId: conversation.id,
    messageId,
  });
}

/**
 * Handle inbound webhook message.
 * - Get or create conversation
 * - Update last message with direction=inbound
 * - Increment unread
 * - Emit Socket.IO events
 */
async function handleInboundMessage(payload) {
  const {
    organizationId,
    contactId,
    whatsappAccountId,
    contactPhone,
    contactName,
    content,
    messageId,
    messageType,
  } = payload;

  if (!organizationId || !contactId || !whatsappAccountId) {
    logger.warn('WHATSAPP_WEBHOOK_INBOUND missing required fields', { payload });
    return;
  }

  const displayContent = content || `[${messageType || 'message'}]`;

  const { conversation } = await conversationService.getOrCreateConversation(
    organizationId,
    contactId,
    whatsappAccountId,
    contactPhone || '',
    contactName || contactPhone || '',
  );

  await conversationService.updateLastMessage(conversation.id, displayContent, 'inbound');
  await conversationService.incrementUnread(conversation.id);

  // Reload to get updated unread count
  const updatedConversation = await conversationService.getConversationById(
    conversation.id,
    organizationId,
  );

  if (io) {
    // Notify conversation room
    io.to(`conversation:${conversation.id}`).emit('new_message', {
      conversationId: conversation.id,
      messageId,
      direction: 'inbound',
      content: displayContent,
      messageType,
      contactPhone,
      contactName,
      timestamp: new Date().toISOString(),
    });

    // Broadcast unread count update
    io.to(`org:${organizationId}`).emit('unread_count_updated', {
      conversationId: conversation.id,
      unreadCount: updatedConversation.unreadCount,
    });

    // Notify assigned agent
    if (conversation.assignedUserId) {
      io.to(`user:${conversation.assignedUserId}`).emit('new_message', {
        conversationId: conversation.id,
        messageId,
        direction: 'inbound',
        content: displayContent,
        contactName: conversation.contactName,
        contactPhone: conversation.contactPhone,
        timestamp: new Date().toISOString(),
      });
    }

    // Broadcast conversation update to org
    io.to(`org:${organizationId}`).emit('conversation_updated', {
      conversationId: conversation.id,
      lastMessageContent: displayContent,
      lastMessageAt: new Date().toISOString(),
      lastMessageDirection: 'inbound',
      unreadCount: updatedConversation.unreadCount,
      status: updatedConversation.status,
    });
  }

  logger.info('Inbound message processed for conversation', {
    conversationId: conversation.id,
    messageId,
  });
}

/**
 * Handle message status updates (delivered, read, failed).
 */
async function handleMessageStatus(topic, payload) {
  const { conversationId, messageId, status } = payload;

  if (!messageId) return;

  if (io && conversationId) {
    io.to(`conversation:${conversationId}`).emit('message_status', {
      conversationId,
      messageId,
      status,
      timestamp: new Date().toISOString(),
    });
  }

  logger.info('Message status update processed', { topic, messageId, status });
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
