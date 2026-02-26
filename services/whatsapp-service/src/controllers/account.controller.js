'use strict';

const { createLogger, success, created, paginated, NotFoundError } = require('../../../../shared');
const accountService = require('../services/account.service');
const { publishAccountDisconnected } = require('../kafka/producers');

const logger = createLogger('whatsapp-service:account-controller');

/**
 * POST /accounts — Manual add of a WhatsApp account.
 */
async function createAccount(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;
    const account = await accountService.createAccount(req.body, userId, organizationId);
    logger.info('WhatsApp account created', { accountId: account.id, userId });
    return created(res, account, 'WhatsApp account created successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /accounts — List accounts for the organization.
 */
async function listAccounts(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { page, limit, status } = req.query;
    const result = await accountService.listAccounts(organizationId, { page, limit, status });
    return paginated(res, result.accounts, result.total, result.page, result.limit);
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /accounts/:id — Get a single account.
 */
async function getAccount(req, res, next) {
  try {
    const { organizationId } = req.user;
    const account = await accountService.getAccountById(req.params.id, organizationId);
    return success(res, account);
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /accounts/:id — Update account.
 */
async function updateAccount(req, res, next) {
  try {
    const { organizationId } = req.user;
    const account = await accountService.updateAccount(req.params.id, organizationId, req.body);
    logger.info('WhatsApp account updated', { accountId: req.params.id });
    return success(res, account, 'WhatsApp account updated successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /accounts/:id — Soft-delete account.
 */
async function deleteAccount(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await accountService.deleteAccount(req.params.id, organizationId);
    logger.info('WhatsApp account deleted', { accountId: req.params.id });

    // Publish disconnected event
    await publishAccountDisconnected(organizationId, {
      accountId: req.params.id,
      organizationId,
    });

    return success(res, result, 'WhatsApp account deleted successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /accounts/:id/test — Test connection to Meta API.
 */
async function testConnection(req, res, next) {
  try {
    const { organizationId } = req.user;
    const result = await accountService.testConnection(req.params.id, organizationId);
    return success(res, result, result.success ? 'Connection successful' : 'Connection failed');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /accounts/:id/subscribe-app — Subscribe app to WABA webhooks.
 */
async function subscribeApp(req, res, next) {
  try {
    const { organizationId } = req.user;
    const { account, accessToken } = await accountService.getDecryptedToken(req.params.id, organizationId);
    const metaService = require('../services/meta.service');
    const result = await metaService.subscribeApp(account.wabaId, accessToken);
    logger.info('App subscribed to WABA webhooks', { accountId: req.params.id, wabaId: account.wabaId });
    return success(res, result, 'App subscribed to webhooks successfully');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAccount,
  listAccounts,
  getAccount,
  updateAccount,
  deleteAccount,
  testConnection,
  subscribeApp,
};
