'use strict';

const Joi = require('joi');

// ─── Auth Validators ───────────────────────────────────────────────────────

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

const updateProfileSchema = Joi.object({
  firstName: Joi.string().min(1).max(100),
  lastName: Joi.string().min(1).max(100),
  currentPassword: Joi.string().min(6),
  newPassword: Joi.string().min(8).max(128),
  avatarUrl: Joi.string().uri().allow(null, ''),
}).min(1);

// ─── User Validators ──────────────────────────────────────────────────────

const listUsersSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().allow('').max(200),
  status: Joi.string().valid('active', 'suspended', 'inactive').allow(''),
});

const suspendUserSchema = Joi.object({
  reason: Joi.string().max(500).required(),
});

const impersonateUserSchema = Joi.object({
  reason: Joi.string().max(500),
});

// ─── Plan Validators ──────────────────────────────────────────────────────

const createPlanSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  slug: Joi.string().max(100),
  description: Joi.string().max(1000),
  price: Joi.number().min(0).required(),
  currency: Joi.string().length(3).default('INR'),
  interval: Joi.string().valid('monthly', 'yearly').required(),
  features: Joi.object().default({}),
  limits: Joi.object().default({}),
  isActive: Joi.boolean().default(true),
  trialDays: Joi.number().integer().min(0).default(0),
  sortOrder: Joi.number().integer().default(0),
});

const updatePlanSchema = Joi.object({
  name: Joi.string().min(1).max(100),
  description: Joi.string().max(1000),
  price: Joi.number().min(0),
  currency: Joi.string().length(3),
  interval: Joi.string().valid('monthly', 'yearly'),
  features: Joi.object(),
  limits: Joi.object(),
  isActive: Joi.boolean(),
  trialDays: Joi.number().integer().min(0),
  sortOrder: Joi.number().integer(),
}).min(1);

const listSubscriptionsSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid('active', 'expired', 'cancelled', 'past_due').allow(''),
  planId: Joi.string().uuid().allow(''),
});

const modifySubscriptionSchema = Joi.object({
  planId: Joi.string().uuid(),
  expiresAt: Joi.date().iso(),
  status: Joi.string().valid('active', 'expired', 'cancelled'),
}).min(1);

// ─── Coupon Validators ────────────────────────────────────────────────────

const createCouponSchema = Joi.object({
  code: Joi.string().alphanum().min(3).max(50).required(),
  description: Joi.string().max(500),
  discountType: Joi.string().valid('percentage', 'fixed').required(),
  discountValue: Joi.number().positive().required(),
  maxUses: Joi.number().integer().min(1).allow(null),
  maxUsesPerUser: Joi.number().integer().min(1).default(1),
  validFrom: Joi.date().iso(),
  validUntil: Joi.date().iso(),
  planIds: Joi.array().items(Joi.string().uuid()),
  isActive: Joi.boolean().default(true),
});

const updateCouponSchema = Joi.object({
  description: Joi.string().max(500),
  discountType: Joi.string().valid('percentage', 'fixed'),
  discountValue: Joi.number().positive(),
  maxUses: Joi.number().integer().min(1).allow(null),
  maxUsesPerUser: Joi.number().integer().min(1),
  validFrom: Joi.date().iso(),
  validUntil: Joi.date().iso(),
  planIds: Joi.array().items(Joi.string().uuid()),
  isActive: Joi.boolean(),
}).min(1);

// ─── Setting Validators ───────────────────────────────────────────────────

const updateSettingsSchema = Joi.object({
  settings: Joi.array().items(
    Joi.object({
      key: Joi.string().required(),
      value: Joi.any().required(),
    }),
  ).min(1).required(),
});

// ─── Email Template Validators ────────────────────────────────────────────

const updateEmailTemplateSchema = Joi.object({
  subject: Joi.string().min(1).max(500),
  htmlContent: Joi.string().min(1),
  textContent: Joi.string().allow(null, ''),
  variables: Joi.array().items(Joi.string()),
  isActive: Joi.boolean(),
}).min(1);

const testEmailSchema = Joi.object({
  email: Joi.string().email().required(),
  variables: Joi.object().default({}),
});

// ─── Translation Validators ──────────────────────────────────────────────

const createTranslationKeySchema = Joi.object({
  key: Joi.string().min(1).max(200).required(),
  namespace: Joi.string().min(1).max(100).default('common'),
  description: Joi.string().max(1000).allow(null, ''),
});

const updateTranslationKeySchema = Joi.object({
  key: Joi.string().min(1).max(200),
  namespace: Joi.string().min(1).max(100),
  description: Joi.string().max(1000).allow(null, ''),
}).min(1);

const bulkUpdateTranslationsSchema = Joi.object({
  translations: Joi.array().items(
    Joi.object({
      key: Joi.string().required(),
      value: Joi.string().required(),
      isVerified: Joi.boolean(),
    }),
  ).min(1).required(),
});

// ─── Analytics Validators ─────────────────────────────────────────────────

const dateRangeSchema = Joi.object({
  dateFrom: Joi.date().iso(),
  dateTo: Joi.date().iso(),
});

// ─── Audit Log Validators ─────────────────────────────────────────────────

const listAuditLogsSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  adminId: Joi.string().uuid().allow(''),
  action: Joi.string().max(100).allow(''),
  dateFrom: Joi.date().iso(),
  dateTo: Joi.date().iso(),
});

// ─── Validate middleware factory ──────────────────────────────────────────

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const data = source === 'query' ? req.query : req.body;
    const { error, value } = schema.validate(data, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });

    if (error) {
      const { ValidationError } = require('../../../../shared');
      const details = error.details.map((d) => ({
        field: d.path.join('.'),
        message: d.message,
      }));
      return next(new ValidationError('Validation failed', details));
    }

    if (source === 'query') {
      req.query = value;
    } else {
      req.body = value;
    }

    next();
  };
}

module.exports = {
  validate,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  listUsersSchema,
  suspendUserSchema,
  impersonateUserSchema,
  createPlanSchema,
  updatePlanSchema,
  listSubscriptionsSchema,
  modifySubscriptionSchema,
  createCouponSchema,
  updateCouponSchema,
  updateSettingsSchema,
  updateEmailTemplateSchema,
  testEmailSchema,
  createTranslationKeySchema,
  updateTranslationKeySchema,
  bulkUpdateTranslationsSchema,
  dateRangeSchema,
  listAuditLogsSchema,
};
