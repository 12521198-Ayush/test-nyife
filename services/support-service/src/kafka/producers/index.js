'use strict';

const { producer, connectProducer } = require('../../config/kafka');
const { createLogger, kafka: topics } = require('../../../../../shared');

const logger = createLogger('support-service:kafka-producer');

let isConnected = false;

/**
 * Initialise the Kafka producer (idempotent).
 */
async function initProducer() {
  if (isConnected) return;
  await connectProducer();
  isConnected = true;
}

/**
 * Publish an event to a Kafka topic.
 */
async function publishEvent(topic, key, payload) {
  try {
    await producer.send({
      topic,
      messages: [
        {
          key: String(key),
          value: JSON.stringify({
            ...payload,
            timestamp: new Date().toISOString(),
            source: 'support-service',
          }),
        },
      ],
    });
    logger.info('Kafka event published', { topic, key });
  } catch (err) {
    logger.error('Failed to publish Kafka event', { topic, key, error: err.message });
  }
}

/**
 * Publish ticket.created event.
 */
async function publishTicketCreated(ticketId, payload) {
  return publishEvent(topics.TICKET_CREATED || 'ticket.created', ticketId, payload);
}

/**
 * Publish ticket.replied event.
 */
async function publishTicketReplied(ticketId, payload) {
  return publishEvent(topics.TICKET_REPLIED || 'ticket.replied', ticketId, payload);
}

/**
 * Publish ticket.resolved event.
 */
async function publishTicketResolved(ticketId, payload) {
  return publishEvent(topics.TICKET_RESOLVED || 'ticket.resolved', ticketId, payload);
}

/**
 * Publish ticket.closed event.
 */
async function publishTicketClosed(ticketId, payload) {
  return publishEvent('ticket.closed', ticketId, payload);
}

module.exports = {
  initProducer,
  publishEvent,
  publishTicketCreated,
  publishTicketReplied,
  publishTicketResolved,
  publishTicketClosed,
};
