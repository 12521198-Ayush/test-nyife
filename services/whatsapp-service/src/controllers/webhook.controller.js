'use strict';

const { createLogger } = require('../../../../shared');
const webhookService = require('../services/webhook.service');
const db = require('../models');

const logger = createLogger('whatsapp-service:webhook-controller');

const { WebhookLog } = db;
const META_WEBHOOK_VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || '';
const META_APP_SECRET = process.env.META_APP_SECRET || '';

/**
 * GET /webhooks/meta — Meta webhook verification.
 * Meta sends hub.mode, hub.verify_token, hub.challenge.
 */
function verify(req, res) {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  logger.info('Webhook verification request', { mode, tokenMatch: token === META_WEBHOOK_VERIFY_TOKEN });

  if (mode === 'subscribe' && token === META_WEBHOOK_VERIFY_TOKEN) {
    logger.info('Webhook verified successfully');
    return res.status(200).send(challenge);
  }

  logger.warn('Webhook verification failed', { mode, token });
  return res.status(403).send('Forbidden');
}

/**
 * POST /webhooks/meta — Receive webhook events from Meta.
 *
 * IMPORTANT:
 * 1. Verify X-Hub-Signature-256
 * 2. Parse payload
 * 3. Route events to Kafka
 * 4. Log to WebhookLog
 * 5. Always return 200 immediately (Meta requirement)
 */
async function handler(req, res) {
  // Always return 200 immediately — Meta requires fast response
  res.status(200).send('EVENT_RECEIVED');

  const signature = req.headers['x-hub-signature-256'];
  const rawBody = req.body; // Buffer because of express.raw()

  try {
    // 1. Verify signature
    const isValid = webhookService.verifySignature(rawBody, signature, META_APP_SECRET);
    if (!isValid) {
      logger.warn('Invalid webhook signature — processing skipped', { signature });
      await WebhookLog.create({
        eventType: 'signature_invalid',
        payload: null,
        error: 'Invalid X-Hub-Signature-256',
      });
      return;
    }

    // 2. Parse the raw body to JSON
    let payload;
    try {
      payload = JSON.parse(rawBody.toString('utf8'));
    } catch (parseErr) {
      logger.error('Failed to parse webhook payload', { error: parseErr.message });
      await WebhookLog.create({
        eventType: 'parse_error',
        error: parseErr.message,
      });
      return;
    }

    // 3. Parse webhook payload into structured events
    const events = webhookService.parseWebhookPayload(payload);
    logger.info('Webhook events parsed', { count: events.length });

    // 4. Route events to Kafka topics
    await webhookService.routeToKafka(events);

    // 5. Log each event
    const logPromises = events.map((event) =>
      WebhookLog.create({
        wabaId: event.wabaId || null,
        eventType: event.type,
        payload: event,
        processedAt: new Date(),
      }).catch((logErr) => {
        logger.error('Failed to log webhook event', { error: logErr.message });
      }),
    );

    await Promise.allSettled(logPromises);

    logger.info('Webhook processing complete', { eventCount: events.length });
  } catch (err) {
    // Log but don't throw — we already sent 200
    logger.error('Webhook processing error', { error: err.message, stack: err.stack });
    await WebhookLog.create({
      eventType: 'processing_error',
      error: err.message,
    }).catch(() => {});
  }
}

module.exports = { verify, handler };
