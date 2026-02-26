'use strict';

const { Router } = require('express');
const paymentController = require('../controllers/payment.controller');
const { authenticate } = require('../middlewares/auth');
const { validate } = require('../middlewares/validate');
const {
  createOrderSchema,
  verifyRazorpaySchema,
  paymentHistorySchema,
  paymentIdSchema,
  refundRequestSchema,
} = require('../utils/validators');

const router = Router();

// ─── Authenticated routes ──────────────────────────────────────────────────
router.post(
  '/create-order',
  authenticate,
  validate(createOrderSchema, 'body'),
  paymentController.createOrder,
);

router.post(
  '/verify',
  authenticate,
  validate(verifyRazorpaySchema, 'body'),
  paymentController.verifyPayment,
);

router.get(
  '/history',
  authenticate,
  validate(paymentHistorySchema, 'query'),
  paymentController.getPaymentHistory,
);

router.get(
  '/:id',
  authenticate,
  validate(paymentIdSchema, 'params'),
  paymentController.getPaymentDetail,
);

router.post(
  '/:id/refund',
  authenticate,
  validate(paymentIdSchema, 'params'),
  validate(refundRequestSchema, 'body'),
  paymentController.requestRefund,
);

// ─── Webhook routes (NO auth — signature verified internally) ──────────────
// NOTE: These routes expect raw body (Buffer). The app.js configures
// express.raw({ type: 'application/json' }) for /webhooks/* paths.
router.post(
  '/webhooks/razorpay',
  paymentController.handleRazorpayWebhook,
);

router.post(
  '/webhooks/stripe',
  paymentController.handleStripeWebhook,
);

module.exports = router;
