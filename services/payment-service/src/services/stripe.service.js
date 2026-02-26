'use strict';

const Stripe = require('stripe');
const { createLogger } = require('../../../../shared');

const logger = createLogger('payment-service:stripe');

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2023-10-16',
});

/**
 * Create a Stripe Checkout Session.
 * @param {number} amount - Amount in smallest currency unit (cents for USD, paisa for INR)
 * @param {string} currency - Currency code (e.g., 'usd', 'inr')
 * @param {Object} metadata - Metadata to attach (paymentIntentId, purpose, etc.)
 * @param {string} successUrl - Redirect URL on success
 * @param {string} cancelUrl - Redirect URL on cancel
 * @returns {Promise<Object>} Stripe Checkout Session
 */
async function createCheckoutSession(amount, currency, metadata, successUrl, cancelUrl) {
  try {
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: currency.toLowerCase(),
            product_data: {
              name: metadata.productName || 'Nyife Payment',
              description: metadata.description || `Payment for ${metadata.purpose || 'services'}`,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata,
    });

    logger.info('Stripe checkout session created', { sessionId: session.id, amount, currency });
    return session;
  } catch (err) {
    logger.error('Failed to create Stripe checkout session', {
      error: err.message,
      amount,
      currency,
    });
    throw err;
  }
}

/**
 * Construct and verify a Stripe webhook event.
 * @param {Buffer} rawBody - Raw request body
 * @param {string} signature - Stripe-Signature header
 * @returns {Object} Verified Stripe event
 */
function constructWebhookEvent(rawBody, signature) {
  try {
    const event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET,
    );
    logger.info('Stripe webhook event verified', { type: event.type, id: event.id });
    return event;
  } catch (err) {
    logger.error('Stripe webhook signature verification failed', { error: err.message });
    throw err;
  }
}

/**
 * Create a Stripe refund.
 * @param {string} paymentIntentId - Stripe payment_intent ID
 * @param {number} amount - Refund amount in smallest currency unit
 * @returns {Promise<Object>} Stripe Refund object
 */
async function createRefund(paymentIntentId, amount) {
  try {
    const refund = await stripe.refunds.create({
      payment_intent: paymentIntentId,
      amount,
    });

    logger.info('Stripe refund created', { refundId: refund.id, paymentIntentId, amount });
    return refund;
  } catch (err) {
    logger.error('Failed to create Stripe refund', {
      error: err.message,
      paymentIntentId,
      amount,
    });
    throw err;
  }
}

/**
 * Retrieve a Stripe Checkout Session with expanded payment_intent.
 * @param {string} sessionId - Stripe Checkout Session ID
 * @returns {Promise<Object>} Stripe Checkout Session
 */
async function retrieveCheckoutSession(sessionId) {
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['payment_intent'],
    });
    return session;
  } catch (err) {
    logger.error('Failed to retrieve Stripe checkout session', {
      error: err.message,
      sessionId,
    });
    throw err;
  }
}

module.exports = {
  createCheckoutSession,
  constructWebhookEvent,
  createRefund,
  retrieveCheckoutSession,
};
