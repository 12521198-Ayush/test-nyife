'use strict';

const {
  createLogger,
  success,
  created,
  paginated,
} = require('../../../../shared');
const paymentService = require('../services/payment.service');

const logger = createLogger('payment-service:controller');

/**
 * POST /create-order
 * Create a payment order (Razorpay order or Stripe checkout session).
 */
async function createOrder(req, res, next) {
  try {
    const { provider, purpose, amount, currency, metadata } = req.body;

    const result = await paymentService.createOrder(
      req.user.id,
      req.organizationId,
      { provider, purpose, amount, currency, metadata },
    );

    return created(res, result, 'Payment order created successfully');
  } catch (err) {
    logger.error('Create order failed', { error: err.message, userId: req.user?.id });
    return next(err);
  }
}

/**
 * POST /verify
 * Verify a Razorpay payment after frontend checkout.
 */
async function verifyPayment(req, res, next) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    const payment = await paymentService.verifyRazorpayPayment(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    );

    return success(res, payment, 'Payment verified successfully');
  } catch (err) {
    logger.error('Payment verification failed', { error: err.message });
    return next(err);
  }
}

/**
 * GET /history
 * List user's payments (paginated).
 */
async function getPaymentHistory(req, res, next) {
  try {
    const { page, limit } = req.query;

    const result = await paymentService.listPayments(
      req.user.id,
      req.organizationId,
      page,
      limit,
    );

    return paginated(res, result.payments, result.total, result.page, result.limit, 'Payments retrieved');
  } catch (err) {
    logger.error('Get payment history failed', { error: err.message, userId: req.user?.id });
    return next(err);
  }
}

/**
 * GET /:id
 * Get payment detail by ID.
 */
async function getPaymentDetail(req, res, next) {
  try {
    const payment = await paymentService.getPaymentDetail(req.params.id, req.user.id);
    return success(res, payment, 'Payment detail retrieved');
  } catch (err) {
    logger.error('Get payment detail failed', { error: err.message, paymentId: req.params.id });
    return next(err);
  }
}

/**
 * POST /:id/refund
 * Request a refund for a payment.
 */
async function requestRefund(req, res, next) {
  try {
    const { amount, reason } = req.body;

    const refund = await paymentService.requestRefund(
      req.params.id,
      req.user.id,
      { amount, reason },
    );

    return created(res, refund, 'Refund request submitted');
  } catch (err) {
    logger.error('Refund request failed', { error: err.message, paymentId: req.params.id });
    return next(err);
  }
}

/**
 * POST /webhooks/razorpay
 * Razorpay webhook handler — NO auth, raw body for signature verification.
 */
async function handleRazorpayWebhook(req, res, next) {
  try {
    const signature = req.headers['x-razorpay-signature'];

    if (!signature) {
      return res.status(400).json({ error: 'Missing X-Razorpay-Signature header' });
    }

    // req.body is a Buffer when using express.raw()
    const rawBody = req.body;
    const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    const body = JSON.parse(bodyStr);

    const result = await paymentService.handleRazorpayWebhook(body, signature);

    logger.info('Razorpay webhook processed', { result });
    return res.status(200).json({ status: 'ok', ...result });
  } catch (err) {
    logger.error('Razorpay webhook failed', { error: err.message });
    // Always return 200 to Razorpay to prevent retries on validation errors
    return res.status(200).json({ status: 'error', message: err.message });
  }
}

/**
 * POST /webhooks/stripe
 * Stripe webhook handler — NO auth, raw body for signature verification.
 */
async function handleStripeWebhook(req, res, next) {
  try {
    const signature = req.headers['stripe-signature'];

    if (!signature) {
      return res.status(400).json({ error: 'Missing Stripe-Signature header' });
    }

    // req.body is a Buffer when using express.raw()
    const rawBody = req.body;

    const result = await paymentService.handleStripeWebhook(rawBody, signature);

    logger.info('Stripe webhook processed', { result });
    return res.status(200).json({ status: 'ok', ...result });
  } catch (err) {
    logger.error('Stripe webhook failed', { error: err.message });
    return res.status(200).json({ status: 'error', message: err.message });
  }
}

module.exports = {
  createOrder,
  verifyPayment,
  getPaymentHistory,
  getPaymentDetail,
  requestRefund,
  handleRazorpayWebhook,
  handleStripeWebhook,
};
