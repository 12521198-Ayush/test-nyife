'use strict';

const { createLogger, success, created } = require('../../../../shared');
const apiTokenService = require('../services/apiToken.service');
const db = require('../models');

const logger = createLogger('user-service:api-token-controller');

/**
 * GET /api-tokens – List current user's API tokens.
 */
async function listTokens(req, res, next) {
  try {
    const tokens = await apiTokenService.listTokens(db, req.user.id);
    return success(res, tokens, 'API tokens retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api-tokens – Create a new API token.
 */
async function createToken(req, res, next) {
  try {
    const token = await apiTokenService.createToken(db, req.user.id, req.body);
    return created(res, token, 'API token created — save the token, it will not be shown again');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api-tokens/:id – Revoke an API token.
 */
async function revokeToken(req, res, next) {
  try {
    const result = await apiTokenService.revokeToken(db, req.user.id, req.params.id);
    return success(res, result, 'API token revoked');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api-tokens/verify – Verify an API token by its hash (used by gateway).
 */
async function verifyToken(req, res, next) {
  try {
    const { hashedToken } = req.query;

    if (!hashedToken) {
      const { ValidationError } = require('../../../../shared');
      return next(new ValidationError('hashedToken query parameter is required'));
    }

    const result = await apiTokenService.verifyToken(db, hashedToken);

    if (!result) {
      const { UnauthorizedError } = require('../../../../shared');
      return next(new UnauthorizedError('Invalid or expired API token'));
    }

    return success(res, result, 'Token verified');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTokens,
  createToken,
  revokeToken,
  verifyToken,
};
