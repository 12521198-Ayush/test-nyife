'use strict';

const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');
const {
  createLogger,
  NotFoundError,
  ValidationError,
  AppError,
} = require('../../../../shared');
const db = require('../models');
const razorpayService = require('./razorpay.service');
const stripeService = require('./stripe.service');
const { publishEvent } = require('../kafka/producers');

const logger = createLogger('payment-service:service');

const { PaymentIntent, Payment, Refund } = db;

/**
 * Create a payment order (Razorpay order or Stripe checkout session).
 */
async function createOrder(userId, organizationId, { provider, purpose, amount, currency = 'INR', metadata = {} }) {
  const transaction = await db.sequelize.transaction();

  try {
    // 1. Create PaymentIntent in DB
    const paymentIntent = await PaymentIntent.create({
      id: uuidv4(),
      organizationId,
      userId,
      provider,
      purpose,
      amount,
      currency,
      status: 'created',
      metadata: { ...metadata },
      expiresAt: new Date(Date.now() + 30 * 60 * 1000), // 30 min expiry
    }, { transaction });

    let providerResponse;

    // 2. Create order with payment provider
    if (provider === 'razorpay') {
      const order = await razorpayService.createOrder(
        Number(amount),
        currency,
        paymentIntent.id,
      );

      providerResponse = {
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
      };

      await paymentIntent.update(
        { providerOrderId: order.id, status: 'processing' },
        { transaction },
      );
    } else if (provider === 'stripe') {
      const successUrl = metadata.successUrl || `${process.env.FRONTEND_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = metadata.cancelUrl || `${process.env.FRONTEND_URL}/payment/cancel`;

      const session = await stripeService.createCheckoutSession(
        Number(amount),
        currency,
        {
          paymentIntentId: paymentIntent.id,
          purpose,
          organizationId,
          userId,
          ...metadata,
        },
        successUrl,
        cancelUrl,
      );

      providerResponse = {
        sessionId: session.id,
        sessionUrl: session.url,
      };

      await paymentIntent.update(
        { providerOrderId: session.id, status: 'processing' },
        { transaction },
      );
    } else {
      throw new ValidationError(`Unsupported payment provider: ${provider}`);
    }

    await transaction.commit();

    logger.info('Payment order created', {
      paymentIntentId: paymentIntent.id,
      provider,
      purpose,
      amount,
    });

    return {
      paymentIntentId: paymentIntent.id,
      provider,
      purpose,
      amount,
      currency,
      ...providerResponse,
    };
  } catch (err) {
    await transaction.rollback();
    logger.error('Failed to create payment order', { error: err.message, userId, provider });
    throw err;
  }
}

/**
 * Verify a Razorpay payment (called from frontend after successful payment).
 */
async function verifyRazorpayPayment(razorpayOrderId, razorpayPaymentId, razorpaySignature) {
  // 1. Verify signature
  const isValid = razorpayService.verifySignature(
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    process.env.RAZORPAY_KEY_SECRET,
  );

  if (!isValid) {
    throw new ValidationError('Invalid payment signature');
  }

  const transaction = await db.sequelize.transaction();

  try {
    // 2. Find PaymentIntent
    const paymentIntent = await PaymentIntent.findOne({
      where: { providerOrderId: razorpayOrderId },
      transaction,
    });

    if (!paymentIntent) {
      throw new NotFoundError('Payment intent not found');
    }

    // 3. Idempotency: check if Payment already exists
    const existingPayment = await Payment.findOne({
      where: { providerPaymentId: razorpayPaymentId },
      transaction,
    });

    if (existingPayment) {
      await transaction.commit();
      return existingPayment;
    }

    // 4. Fetch payment details from Razorpay
    let razorpayPayment;
    try {
      razorpayPayment = await razorpayService.fetchPayment(razorpayPaymentId);
    } catch {
      razorpayPayment = {};
    }

    // 5. Create Payment record
    const payment = await Payment.create({
      id: uuidv4(),
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'razorpay',
      providerPaymentId: razorpayPaymentId,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      status: 'captured',
      method: razorpayPayment.method || null,
      providerData: razorpayPayment,
      paidAt: new Date(),
    }, { transaction });

    // 6. Update PaymentIntent status
    await paymentIntent.update({ status: 'completed' }, { transaction });

    await transaction.commit();

    // 7. Publish Kafka event
    await publishEvent('payment.completed', paymentIntent.organizationId, {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'razorpay',
      purpose: paymentIntent.purpose,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      metadata: paymentIntent.metadata,
    });

    logger.info('Razorpay payment verified and captured', {
      paymentId: payment.id,
      razorpayOrderId,
      razorpayPaymentId,
    });

    return payment;
  } catch (err) {
    await transaction.rollback();
    logger.error('Failed to verify Razorpay payment', { error: err.message, razorpayOrderId });
    throw err;
  }
}

/**
 * Handle Razorpay webhook events.
 */
async function handleRazorpayWebhook(body, signature) {
  // 1. Verify webhook signature
  const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
  const isValid = razorpayService.verifyWebhookSignature(
    rawBody,
    signature,
    process.env.RAZORPAY_WEBHOOK_SECRET,
  );

  if (!isValid) {
    throw new ValidationError('Invalid webhook signature');
  }

  const event = typeof body === 'string' ? JSON.parse(body) : body;
  const eventType = event.event;
  const payload = event.payload;

  logger.info('Razorpay webhook received', { event: eventType });

  if (eventType === 'payment.captured') {
    const rpPayment = payload.payment.entity;

    // Idempotency check
    const existing = await Payment.findOne({
      where: { providerPaymentId: rpPayment.id },
    });
    if (existing) {
      logger.info('Payment already processed (idempotent skip)', { providerPaymentId: rpPayment.id });
      return { status: 'already_processed' };
    }

    const paymentIntent = await PaymentIntent.findOne({
      where: { providerOrderId: rpPayment.order_id },
    });

    if (!paymentIntent) {
      logger.warn('PaymentIntent not found for webhook', { orderId: rpPayment.order_id });
      return { status: 'intent_not_found' };
    }

    const payment = await Payment.create({
      id: uuidv4(),
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'razorpay',
      providerPaymentId: rpPayment.id,
      amount: rpPayment.amount,
      currency: rpPayment.currency,
      status: 'captured',
      method: rpPayment.method || null,
      providerData: rpPayment,
      paidAt: new Date(),
    });

    await paymentIntent.update({ status: 'completed' });

    await publishEvent('payment.completed', paymentIntent.organizationId, {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'razorpay',
      purpose: paymentIntent.purpose,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      metadata: paymentIntent.metadata,
    });

    return { status: 'captured', paymentId: payment.id };
  }

  if (eventType === 'payment.failed') {
    const rpPayment = payload.payment.entity;

    const paymentIntent = await PaymentIntent.findOne({
      where: { providerOrderId: rpPayment.order_id },
    });

    if (paymentIntent) {
      await paymentIntent.update({ status: 'failed' });

      await publishEvent('payment.failed', paymentIntent.organizationId, {
        paymentIntentId: paymentIntent.id,
        organizationId: paymentIntent.organizationId,
        userId: paymentIntent.userId,
        provider: 'razorpay',
        reason: rpPayment.error_description || 'Payment failed',
      });
    }

    return { status: 'failed' };
  }

  if (eventType === 'refund.processed') {
    const rpRefund = payload.refund.entity;

    const refund = await Refund.findOne({
      where: { providerRefundId: rpRefund.id },
    });

    if (refund) {
      await refund.update({
        status: 'processed',
        processedAt: new Date(),
      });

      await publishEvent('payment.refunded', refund.organizationId, {
        refundId: refund.id,
        paymentId: refund.paymentId,
        organizationId: refund.organizationId,
        amount: refund.amount,
        provider: 'razorpay',
      });
    }

    return { status: 'refund_processed' };
  }

  logger.info('Unhandled Razorpay webhook event', { event: eventType });
  return { status: 'ignored' };
}

/**
 * Handle Stripe webhook events.
 */
async function handleStripeWebhook(rawBody, signature) {
  // 1. Verify and construct event
  const event = stripeService.constructWebhookEvent(rawBody, signature);

  logger.info('Stripe webhook received', { type: event.type, id: event.id });

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const metadata = session.metadata || {};
    const paymentIntentId = metadata.paymentIntentId;

    if (!paymentIntentId) {
      logger.warn('No paymentIntentId in Stripe session metadata');
      return { status: 'missing_metadata' };
    }

    const paymentIntent = await PaymentIntent.findByPk(paymentIntentId);
    if (!paymentIntent) {
      logger.warn('PaymentIntent not found for Stripe webhook', { paymentIntentId });
      return { status: 'intent_not_found' };
    }

    // Idempotency check
    const existing = await Payment.findOne({
      where: { providerPaymentId: session.payment_intent },
    });
    if (existing) {
      logger.info('Payment already processed (idempotent skip)', { providerPaymentId: session.payment_intent });
      return { status: 'already_processed' };
    }

    const payment = await Payment.create({
      id: uuidv4(),
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'stripe',
      providerPaymentId: session.payment_intent,
      amount: session.amount_total,
      currency: session.currency,
      status: 'captured',
      method: 'card',
      providerData: session,
      paidAt: new Date(),
    });

    await paymentIntent.update({ status: 'completed' });

    await publishEvent('payment.completed', paymentIntent.organizationId, {
      paymentId: payment.id,
      paymentIntentId: paymentIntent.id,
      organizationId: paymentIntent.organizationId,
      userId: paymentIntent.userId,
      provider: 'stripe',
      purpose: paymentIntent.purpose,
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      metadata: paymentIntent.metadata,
    });

    return { status: 'captured', paymentId: payment.id };
  }

  if (event.type === 'payment_intent.payment_failed') {
    const stripePaymentIntent = event.data.object;

    // Find our PaymentIntent by providerOrderId (the checkout session ID)
    // We need to look for it differently since PI doesn't directly store the stripe PI id
    const paymentIntents = await PaymentIntent.findAll({
      where: {
        provider: 'stripe',
        status: 'processing',
      },
    });

    // Find the matching one via metadata if possible
    for (const pi of paymentIntents) {
      if (pi.metadata?.stripePaymentIntentId === stripePaymentIntent.id) {
        await pi.update({ status: 'failed' });

        await publishEvent('payment.failed', pi.organizationId, {
          paymentIntentId: pi.id,
          organizationId: pi.organizationId,
          userId: pi.userId,
          provider: 'stripe',
          reason: stripePaymentIntent.last_payment_error?.message || 'Payment failed',
        });
        break;
      }
    }

    return { status: 'failed' };
  }

  logger.info('Unhandled Stripe webhook event', { type: event.type });
  return { status: 'ignored' };
}

/**
 * List payments for a user (paginated).
 */
async function listPayments(userId, organizationId, page = 1, limit = 20) {
  const offset = (page - 1) * limit;

  const { count, rows } = await Payment.findAndCountAll({
    where: { userId, organizationId },
    include: [
      {
        model: PaymentIntent,
        as: 'paymentIntent',
        attributes: ['id', 'purpose', 'status', 'metadata'],
      },
    ],
    order: [['createdAt', 'DESC']],
    limit: Number(limit),
    offset: Number(offset),
  });

  return { payments: rows, total: count, page: Number(page), limit: Number(limit) };
}

/**
 * Get payment detail by ID.
 */
async function getPaymentDetail(paymentId, userId) {
  const payment = await Payment.findOne({
    where: { id: paymentId, userId },
    include: [
      {
        model: PaymentIntent,
        as: 'paymentIntent',
        attributes: ['id', 'purpose', 'status', 'metadata', 'providerOrderId'],
      },
      {
        model: Refund,
        as: 'refunds',
      },
    ],
  });

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  return payment;
}

/**
 * Request a refund for a payment.
 */
async function requestRefund(paymentId, userId, { amount, reason }) {
  const payment = await Payment.findOne({
    where: { id: paymentId, userId },
    include: [{ model: PaymentIntent, as: 'paymentIntent' }],
  });

  if (!payment) {
    throw new NotFoundError('Payment not found');
  }

  if (payment.status === 'refunded') {
    throw new ValidationError('Payment is already refunded');
  }

  if (payment.status !== 'captured') {
    throw new ValidationError('Only captured payments can be refunded');
  }

  const refundAmount = amount || payment.amount;

  if (refundAmount > payment.amount) {
    throw new ValidationError('Refund amount exceeds payment amount');
  }

  const transaction = await db.sequelize.transaction();

  try {
    let providerRefund;

    // Call provider refund API
    if (payment.provider === 'razorpay') {
      providerRefund = await razorpayService.createRefund(
        payment.providerPaymentId,
        Number(refundAmount),
      );
    } else if (payment.provider === 'stripe') {
      providerRefund = await stripeService.createRefund(
        payment.providerPaymentId,
        Number(refundAmount),
      );
    }

    // Create Refund record
    const refund = await Refund.create({
      id: uuidv4(),
      paymentId: payment.id,
      organizationId: payment.organizationId,
      userId: payment.userId,
      provider: payment.provider,
      providerRefundId: providerRefund?.id || null,
      amount: refundAmount,
      reason: reason || null,
      status: 'pending',
    }, { transaction });

    // Update payment status if full refund
    if (Number(refundAmount) === Number(payment.amount)) {
      await payment.update({ status: 'refunded' }, { transaction });
      await payment.paymentIntent.update({ status: 'refunded' }, { transaction });
    }

    await transaction.commit();

    // Publish Kafka event
    await publishEvent('payment.refunded', payment.organizationId, {
      refundId: refund.id,
      paymentId: payment.id,
      paymentIntentId: payment.paymentIntentId,
      organizationId: payment.organizationId,
      userId: payment.userId,
      amount: refundAmount,
      provider: payment.provider,
      purpose: payment.paymentIntent?.purpose,
    });

    logger.info('Refund requested', {
      refundId: refund.id,
      paymentId,
      amount: refundAmount,
    });

    return refund;
  } catch (err) {
    await transaction.rollback();
    logger.error('Failed to request refund', { error: err.message, paymentId });
    throw err;
  }
}

module.exports = {
  createOrder,
  verifyRazorpayPayment,
  handleRazorpayWebhook,
  handleStripeWebhook,
  listPayments,
  getPaymentDetail,
  requestRefund,
};
