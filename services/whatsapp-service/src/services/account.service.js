'use strict';

const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  encrypt,
  decrypt,
  NotFoundError,
  ConflictError,
} = require('../../../../shared');
const db = require('../models');
const metaService = require('./meta.service');

const logger = createLogger('whatsapp-service:account-service');

const { WhatsAppAccount, PhoneNumber, BusinessProfile } = db;

/**
 * Create a new WhatsApp account (manual add).
 */
async function createAccount(data, userId, organizationId) {
  logger.info('Creating WhatsApp account', { wabaId: data.wabaId, userId });

  // Check for duplicate phoneNumberId
  const existing = await WhatsAppAccount.findOne({
    where: { phoneNumberId: data.phoneNumberId },
  });
  if (existing) {
    throw new ConflictError('A WhatsApp account with this Phone Number ID already exists');
  }

  const account = await WhatsAppAccount.create({
    id: uuidv4(),
    userId,
    organizationId,
    wabaId: data.wabaId,
    phoneNumberId: data.phoneNumberId,
    phoneNumber: data.phoneNumber || null,
    displayName: data.displayName || null,
    accessToken: encrypt(data.accessToken),
    appSecret: data.appSecret ? encrypt(data.appSecret) : null,
    webhookVerifyToken: data.webhookVerifyToken || uuidv4(),
    apiVersion: data.apiVersion || 'v18.0',
    autoReadReceipt: data.autoReadReceipt || false,
  });

  return sanitizeAccount(account);
}

/**
 * List WhatsApp accounts for an organization.
 */
async function listAccounts(organizationId, { page = 1, limit = 20, status } = {}) {
  const where = { organizationId };
  if (status) where.status = status;

  const offset = (page - 1) * limit;

  const { rows, count } = await WhatsAppAccount.findAndCountAll({
    where,
    include: [
      { model: BusinessProfile, as: 'businessProfile', attributes: ['about', 'profilePictureUrl', 'vertical'] },
    ],
    limit,
    offset,
    order: [['createdAt', 'DESC']],
  });

  return {
    accounts: rows.map(sanitizeAccount),
    total: count,
    page,
    limit,
  };
}

/**
 * Get a single WhatsApp account by ID.
 */
async function getAccountById(id, organizationId) {
  const account = await WhatsAppAccount.findOne({
    where: { id, organizationId },
    include: [
      { model: PhoneNumber, as: 'phoneNumbers' },
      { model: BusinessProfile, as: 'businessProfile' },
    ],
  });

  if (!account) {
    throw new NotFoundError('WhatsApp account not found');
  }

  return sanitizeAccount(account);
}

/**
 * Update a WhatsApp account.
 */
async function updateAccount(id, organizationId, data) {
  const account = await WhatsAppAccount.findOne({
    where: { id, organizationId },
  });

  if (!account) {
    throw new NotFoundError('WhatsApp account not found');
  }

  const updates = { ...data };
  if (updates.accessToken) {
    updates.accessToken = encrypt(updates.accessToken);
  }
  if (updates.appSecret) {
    updates.appSecret = encrypt(updates.appSecret);
  }

  await account.update(updates);

  return sanitizeAccount(account);
}

/**
 * Soft-delete a WhatsApp account.
 */
async function deleteAccount(id, organizationId) {
  const account = await WhatsAppAccount.findOne({
    where: { id, organizationId },
  });

  if (!account) {
    throw new NotFoundError('WhatsApp account not found');
  }

  await account.destroy(); // paranoid soft-delete
  return { id };
}

/**
 * Test connection to Meta API by validating credentials.
 */
async function testConnection(id, organizationId) {
  const account = await WhatsAppAccount.findOne({
    where: { id, organizationId },
  });

  if (!account) {
    throw new NotFoundError('WhatsApp account not found');
  }

  const accessToken = decrypt(account.accessToken);

  try {
    const result = await metaService.validateCredentials(
      account.phoneNumberId,
      account.wabaId,
      accessToken,
    );

    return { success: true, phoneNumberId: result.id };
  } catch (err) {
    logger.error('Connection test failed', { accountId: id, error: err.message });
    return {
      success: false,
      error: err.response?.data?.error?.message || err.message,
    };
  }
}

/**
 * Get decrypted access token for an account (internal use).
 */
async function getDecryptedToken(id, organizationId) {
  const account = await WhatsAppAccount.findOne({
    where: { id, organizationId },
  });

  if (!account) {
    throw new NotFoundError('WhatsApp account not found');
  }

  return {
    account,
    accessToken: decrypt(account.accessToken),
    appSecret: account.appSecret ? decrypt(account.appSecret) : null,
  };
}

/**
 * Remove sensitive fields from account before returning.
 */
function sanitizeAccount(account) {
  const json = account.toJSON ? account.toJSON() : { ...account };
  delete json.accessToken;
  delete json.access_token;
  delete json.appSecret;
  delete json.app_secret;
  return json;
}

module.exports = {
  createAccount,
  listAccounts,
  getAccountById,
  updateAccount,
  deleteAccount,
  testConnection,
  getDecryptedToken,
};
