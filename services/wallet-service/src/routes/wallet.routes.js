'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  creditSchema,
  debitSchema,
  rechargeSchema,
  paginationQuery,
} = require('../utils/validators');
const {
  getBalance,
  creditWallet,
  debitWallet,
  getTransactions,
  recharge,
} = require('../controllers/wallet.controller');

const router = Router();

// All wallet routes require authentication
router.use(extractUser);

// GET /balance — Get wallet balance
router.get('/balance', getBalance);

// POST /credit — Credit funds
router.post('/credit', validate(creditSchema), creditWallet);

// POST /debit — Debit funds
router.post('/debit', validate(debitSchema), debitWallet);

// GET /transactions — Paginated transaction history
router.get('/transactions', validate(paginationQuery, 'query'), getTransactions);

// POST /recharge — Create recharge payment intent
router.post('/recharge', validate(rechargeSchema), recharge);

module.exports = router;
