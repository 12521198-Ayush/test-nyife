'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const WalletService = require('../services/wallet.service');
const db = require('../models');

const logger = createLogger('wallet-service:wallet-controller');

// Will be set from server.js after Socket.IO init
let walletService = null;

function initController(io) {
  walletService = new WalletService(db, io);
}

/**
 * GET /balance — Get wallet balance for the authenticated user
 */
async function getBalance(req, res, next) {
  try {
    const userId = req.user.id;
    const wallet = await walletService.getOrCreateWallet(userId);

    return success(res, {
      walletId: wallet.id,
      balance: Number(wallet.balance),
      currency: wallet.currency,
      version: wallet.version,
    }, 'Wallet balance fetched');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /credit — Credit funds to wallet
 */
async function creditWallet(req, res, next) {
  try {
    const userId = req.user.id;
    const { amount, remarks, referenceType, referenceId } = req.body;

    const result = await walletService.credit(
      userId,
      amount,
      remarks || 'Manual credit',
      referenceType,
      referenceId,
    );

    return created(res, {
      walletId: result.wallet.id,
      balance: Number(result.wallet.balance),
      transaction: result.transaction,
    }, 'Wallet credited successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /debit — Debit funds from wallet
 */
async function debitWallet(req, res, next) {
  try {
    const userId = req.user.id;
    const { amount, remarks, referenceType, referenceId } = req.body;

    const result = await walletService.debit(
      userId,
      amount,
      remarks || 'Manual debit',
      referenceType,
      referenceId,
    );

    return success(res, {
      walletId: result.wallet.id,
      balance: Number(result.wallet.balance),
      transaction: result.transaction,
    }, 'Wallet debited successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /transactions — Get paginated transaction history
 */
async function getTransactions(req, res, next) {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;

    const { transactions, total } = await walletService.getTransactions(userId, page, limit);

    return paginated(res, transactions, total, page, limit, 'Transactions fetched');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /recharge — Initiate wallet recharge (creates payment intent)
 */
async function recharge(req, res, next) {
  try {
    const userId = req.user.id;
    const { amount, provider = 'razorpay' } = req.body;

    // Ensure wallet exists
    const wallet = await walletService.getOrCreateWallet(userId);

    // We'll forward to payment service via HTTP
    const axios = require('axios');
    const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3006';

    const response = await axios.post(`${PAYMENT_SERVICE_URL}/api/v1/payments/intents`, {
      userId,
      amount,
      currency: wallet.currency,
      provider,
      purpose: 'wallet_recharge',
      referenceId: wallet.id,
      metadata: { walletId: wallet.id },
    });

    return created(res, response.data.data, 'Recharge payment intent created');
  } catch (err) {
    if (err.response) {
      logger.error('Payment service error', { status: err.response.status, data: err.response.data });
    }
    return next(err);
  }
}

module.exports = { initController, getBalance, creditWallet, debitWallet, getTransactions, recharge };
