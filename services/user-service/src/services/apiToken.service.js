'use strict';

const { NotFoundError, ConflictError, createLogger, hashToken, generateToken } = require('../../../../shared');

const logger = createLogger('user-service:api-token-service');

/**
 * Create a new API token. Returns the plain token exactly once.
 */
async function createToken(db, userId, data) {
  const { name, scopes, expiresAt } = data;

  // Generate a token with the nyife_live_ prefix
  const plainToken = generateToken('nyife_live');
  const hashed = hashToken(plainToken);
  const prefix = plainToken.substring(0, 8);

  const token = await db.ApiToken.create({
    userId,
    name,
    hashedToken: hashed,
    prefix,
    scopes,
    expiresAt: expiresAt || null,
  });

  logger.info('API token created', { userId, tokenId: token.id, name });

  return {
    id: token.id,
    name: token.name,
    prefix: token.prefix,
    scopes: token.scopes,
    expiresAt: token.expiresAt,
    createdAt: token.createdAt,
    token: plainToken, // Returned only once
  };
}

/**
 * List all tokens for a user (without hashes).
 */
async function listTokens(db, userId) {
  const tokens = await db.ApiToken.findAll({
    where: { userId },
    attributes: ['id', 'name', 'prefix', 'scopes', 'lastUsedAt', 'expiresAt', 'isRevoked', 'createdAt'],
    order: [['createdAt', 'DESC']],
  });

  return tokens;
}

/**
 * Revoke (soft-delete) an API token.
 */
async function revokeToken(db, userId, tokenId) {
  const token = await db.ApiToken.findOne({
    where: { id: tokenId, userId },
  });

  if (!token) {
    throw new NotFoundError('API token not found');
  }

  if (token.isRevoked) {
    throw new ConflictError('Token is already revoked');
  }

  await token.update({ isRevoked: true });

  logger.info('API token revoked', { userId, tokenId });

  return { id: token.id, isRevoked: true };
}

/**
 * Verify a token by its hash. Used by the gateway for API key authentication.
 */
async function verifyToken(db, hashedToken) {
  const token = await db.ApiToken.findOne({
    where: {
      hashedToken,
      isRevoked: false,
    },
  });

  if (!token) {
    return null;
  }

  // Check expiry
  if (token.expiresAt && new Date(token.expiresAt) < new Date()) {
    logger.warn('Expired API token used', { tokenId: token.id });
    return null;
  }

  // Update last used timestamp (fire-and-forget)
  token.update({ lastUsedAt: new Date() }).catch((err) => {
    logger.error('Failed to update lastUsedAt', { tokenId: token.id, error: err.message });
  });

  return {
    userId: token.userId,
    scopes: token.scopes,
    tokenId: token.id,
    name: token.name,
  };
}

module.exports = {
  createToken,
  listTokens,
  revokeToken,
  verifyToken,
};
