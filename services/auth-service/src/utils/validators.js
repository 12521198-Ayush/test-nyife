'use strict';

const Joi = require('joi');

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).{8,}$/;

const registerSchema = Joi.object({
  email: Joi.string().email().required().trim().lowercase()
    .messages({ 'string.email': 'Please provide a valid email address' }),
  password: Joi.string().min(8).required().pattern(passwordPattern)
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    }),
  firstName: Joi.string().required().trim().min(1).max(100)
    .messages({ 'any.required': 'First name is required' }),
  lastName: Joi.string().trim().max(100).allow('', null),
  phone: Joi.string().trim().max(20).allow('', null),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required().trim().lowercase(),
  password: Joi.string().required(),
  deviceFingerprint: Joi.string().trim().max(255).allow('', null),
});

const refreshSchema = Joi.object({
  refreshToken: Joi.string().trim().allow('', null),
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().email().required().trim().lowercase(),
});

const resetPasswordSchema = Joi.object({
  email: Joi.string().email().required().trim().lowercase(),
  otp: Joi.string().length(6).required()
    .messages({ 'string.length': 'OTP must be exactly 6 characters' }),
  newPassword: Joi.string().min(8).required().pattern(passwordPattern)
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    }),
});

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(8).required().pattern(passwordPattern)
    .messages({
      'string.min': 'Password must be at least 8 characters',
      'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
    }),
});

const verifyEmailSchema = Joi.object({
  token: Joi.string().required(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  verifyEmailSchema,
};
