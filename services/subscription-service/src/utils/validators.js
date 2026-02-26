'use strict';

const Joi = require('joi');

const purchaseSchema = Joi.object({
  planId: Joi.string().uuid().required(),
  organizationId: Joi.string().uuid().required(),
  couponCode: Joi.string().max(50).optional(),
  provider: Joi.string().valid('razorpay', 'stripe').default('razorpay'),
});

const upgradeSchema = Joi.object({
  newPlanId: Joi.string().uuid().required(),
  provider: Joi.string().valid('razorpay', 'stripe').default('razorpay'),
});

const validateCouponSchema = Joi.object({
  code: Joi.string().max(50).required(),
  planId: Joi.string().uuid().required(),
  amount: Joi.number().integer().min(0).required(),
});

const paginationQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const currentSubscriptionQuery = Joi.object({
  organizationId: Joi.string().uuid().required(),
});

const limitsQuery = Joi.object({
  organizationId: Joi.string().uuid().required(),
});

const planIdParam = Joi.object({
  id: Joi.string().uuid().required(),
});

const subscriptionIdParam = Joi.object({
  id: Joi.string().uuid().required(),
});

module.exports = {
  purchaseSchema,
  upgradeSchema,
  validateCouponSchema,
  paginationQuery,
  currentSubscriptionQuery,
  limitsQuery,
  planIdParam,
  subscriptionIdParam,
};
