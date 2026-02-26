'use strict';

const Joi = require('joi');

const creditSchema = Joi.object({
  amount: Joi.number().integer().min(1).required().messages({
    'number.min': 'Amount must be at least 1 paise',
  }),
  remarks: Joi.string().max(500).optional(),
  referenceType: Joi.string().max(50).optional(),
  referenceId: Joi.string().uuid().optional(),
});

const debitSchema = Joi.object({
  amount: Joi.number().integer().min(1).required().messages({
    'number.min': 'Amount must be at least 1 paise',
  }),
  remarks: Joi.string().max(500).optional(),
  referenceType: Joi.string().max(50).optional(),
  referenceId: Joi.string().uuid().optional(),
});

const rechargeSchema = Joi.object({
  amount: Joi.number().integer().min(100).required().messages({
    'number.min': 'Minimum recharge amount is ₹1 (100 paise)',
  }),
  provider: Joi.string().valid('razorpay', 'stripe').default('razorpay'),
});

const paginationQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

module.exports = {
  creditSchema,
  debitSchema,
  rechargeSchema,
  paginationQuery,
};
