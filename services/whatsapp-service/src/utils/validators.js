'use strict';

const Joi = require('joi');

// ─── Account creation (manual add) ─────────────────────────────────────────
const createAccountSchema = Joi.object({
  wabaId: Joi.string().required().label('WABA ID'),
  phoneNumberId: Joi.string().required().label('Phone Number ID'),
  phoneNumber: Joi.string().allow('', null).label('Phone Number'),
  displayName: Joi.string().allow('', null).max(255).label('Display Name'),
  accessToken: Joi.string().required().label('Access Token'),
  appSecret: Joi.string().allow('', null).label('App Secret'),
  webhookVerifyToken: Joi.string().allow('', null).max(255).label('Webhook Verify Token'),
  apiVersion: Joi.string().default('v18.0').label('API Version'),
  autoReadReceipt: Joi.boolean().default(false).label('Auto Read Receipt'),
});

// ─── Account update ─────────────────────────────────────────────────────────
const updateAccountSchema = Joi.object({
  displayName: Joi.string().allow('', null).max(255).label('Display Name'),
  accessToken: Joi.string().allow('', null).label('Access Token'),
  appSecret: Joi.string().allow('', null).label('App Secret'),
  webhookVerifyToken: Joi.string().max(255).label('Webhook Verify Token'),
  apiVersion: Joi.string().label('API Version'),
  autoReadReceipt: Joi.boolean().label('Auto Read Receipt'),
  status: Joi.string().valid('active', 'disconnected', 'suspended').label('Status'),
}).min(1);

// ─── Embedded Signup completion ─────────────────────────────────────────────
const completeSignupSchema = Joi.object({
  code: Joi.string().required().label('Authorization Code'),
  wabaId: Joi.string().required().label('WABA ID'),
  phoneNumberId: Joi.string().required().label('Phone Number ID'),
});

// ─── Business profile update ────────────────────────────────────────────────
const updateProfileSchema = Joi.object({
  about: Joi.string().allow('', null).max(500).label('About'),
  address: Joi.string().allow('', null).max(500).label('Address'),
  description: Joi.string().allow('', null).max(2048).label('Description'),
  email: Joi.string().email().allow('', null).label('Email'),
  vertical: Joi.string().allow('', null).max(100).label('Vertical'),
  websites: Joi.array().items(Joi.string().uri()).max(2).label('Websites'),
}).min(1);

// ─── Query params ───────────────────────────────────────────────────────────
const listAccountsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid('active', 'disconnected', 'suspended'),
});

// ─── Param id ───────────────────────────────────────────────────────────────
const idParamSchema = Joi.object({
  id: Joi.string().uuid().required().label('Account ID'),
});

module.exports = {
  createAccountSchema,
  updateAccountSchema,
  completeSignupSchema,
  updateProfileSchema,
  listAccountsQuerySchema,
  idParamSchema,
};
