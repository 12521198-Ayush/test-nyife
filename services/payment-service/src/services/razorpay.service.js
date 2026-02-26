'use strict';

const crypto = require('crypto');
const axios = require('axios');
const { createLogger } = require('../../../../shared');

const logger = createLogger('payment-service:razorpay');

const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID;
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET;
const RAZORPAY_BASE_URL = 'https://api.razorpay.com/v1';

/**
 * Get Basic Auth header for Razorpay API.
 */
function getAuthHeader() {
  const credentials = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString('base64');
  return `Basic ${credentials}`;
}

/**
 * Create a Razorpay order.
 * @param {number} amount - Amount in paisa
 * @param {string} currency - Currency code (e.g., 'INR')
 * @param {string} receipt - Receipt ID (PaymentIntent ID)
 * @returns {Promise<Object>} Razorpay order object
 */
async function createOrder(amount, currency, receipt) {
  try {
    const { data } = await axios.post(
      `${RAZORPAY_BASE_URL}/orders`,
      { amount, currency, receipt },
      {
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      },
    );

    logger.info('Razorpay order created', { orderId: data.id, amount, currency });
    return data;
  } catch (err) {
    logger.error('Failed to create Razorpay order', {
      error: err.response?.data || err.message,
      amount,
      currency,
    });
    throw err;
  }
}

/**
 * Fetch a Razorpay payment by ID.
 * @param {string} paymentId - Razorpay payment_id
 * @returns {Promise<Object>} Razorpay payment object
 */
async function fetchPayment(paymentId) {
  try {
    const { data } = await axios.get(
      `${RAZORPAY_BASE_URL}/payments/${paymentId}`,
      {
        headers: { Authorization: getAuthHeader() },
        timeout: 30000,
      },
    );

    logger.info('Razorpay payment fetched', { paymentId, status: data.status });
    return data;
  } catch (err) {
    logger.error('Failed to fetch Razorpay payment', {
      error: err.response?.data || err.message,
      paymentId,
    });
    throw err;
  }
}

/**
 * Create a refund for a Razorpay payment.
 * @param {string} paymentId - Razorpay payment_id
 * @param {number} amount - Refund amount in paisa
 * @returns {Promise<Object>} Razorpay refund object
 */
async function createRefund(paymentId, amount) {
  try {
    const { data } = await axios.post(
      `${RAZORPAY_BASE_URL}/payments/${paymentId}/refund`,
      { amount },
      {
        headers: {
          Authorization: getAuthHeader(),
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      },
    );

    logger.info('Razorpay refund created', { paymentId, refundId: data.id, amount });
    return data;
  } catch (err) {
    logger.error('Failed to create Razorpay refund', {
      error: err.response?.data || err.message,
      paymentId,
      amount,
    });
    throw err;
  }
}

/**
 * Verify Razorpay payment signature using HMAC SHA256.
 * @param {string} orderId - Razorpay order_id
 * @param {string} paymentId - Razorpay payment_id
 * @param {string} signature - Razorpay signature
 * @param {string} secret - Razorpay key secret
 * @returns {boolean} Whether the signature is valid
 */
function verifySignature(orderId, paymentId, signature, secret) {
  const body = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature),
    Buffer.from(signature),
  );
}

/**
 * Verify Razorpay webhook signature using HMAC SHA256.
 * @param {string} body - Raw webhook body as string
 * @param {string} signature - X-Razorpay-Signature header
 * @param {string} secret - Razorpay webhook secret
 * @returns {boolean} Whether the webhook signature is valid
 */
function verifyWebhookSignature(body, signature, secret) {
  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(body)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature),
    Buffer.from(signature),
  );
}

module.exports = {
  createOrder,
  fetchPayment,
  createRefund,
  verifySignature,
  verifyWebhookSignature,
};
