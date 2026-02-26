'use strict';

const Joi = require('joi');

// ─── Create Order ──────────────────────────────────────────────────────────
const createOrderSchema = Joi.object({
  provider: Joi.string().valid('razorpay', 'stripe').required()
    .messages({ 'any.only': 'Provider must be razorpay or stripe' }),
  purpose: Joi.string().valid('subscription', 'wallet_recharge').required()
    .messages({ 'any.only': 'Purpose must be subscription or wallet_recharge' }),
  amount: Joi.number().integer().positive().required()
    .messages({ 'number.positive': 'Amount must be a positive integer (in paisa/cents)' }),
  currency: Joi.string().uppercase().length(3).default('INR')
    .messages({ 'string.length': 'Currency must be a 3-letter ISO code' }),
  metadata: Joi.object({
    planId: Joi.string().uuid().optional(),
    subscriptionId: Joi.string().uuid().optional(),
    walletAmount: Joi.number().optional(),
    successUrl: Joi.string().uri().optional(),
    cancelUrl: Joi.string().uri().optional(),
    productName: Joi.string().max(200).optional(),
    description: Joi.string().max(500).optional(),
  }).optional().default({}),
});

// ─── Verify Razorpay Payment ───────────────────────────────────────────────
const verifyRazorpaySchema = Joi.object({
  razorpay_order_id: Joi.string().required()
    .messages({ 'any.required': 'razorpay_order_id is required' }),
  razorpay_payment_id: Joi.string().required()
    .messages({ 'any.required': 'razorpay_payment_id is required' }),
  razorpay_signature: Joi.string().required()
    .messages({ 'any.required': 'razorpay_signature is required' }),
});

// ─── Payment History Query ─────────────────────────────────────────────────
const paymentHistorySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

// ─── Payment ID Param ──────────────────────────────────────────────────────
const paymentIdSchema = Joi.object({
  id: Joi.string().uuid().required()
    .messages({ 'string.guid': 'Invalid payment ID format' }),
});

// ─── Refund Request ────────────────────────────────────────────────────────
const refundRequestSchema = Joi.object({
  amount: Joi.number().integer().positive().optional()
    .messages({ 'number.positive': 'Refund amount must be positive' }),
  reason: Joi.string().max(500).optional(),
});

module.exports = {
  createOrderSchema,
  verifyRazorpaySchema,
  paymentHistorySchema,
  paymentIdSchema,
  refundRequestSchema,
};
