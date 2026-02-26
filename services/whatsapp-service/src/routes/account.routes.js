'use strict';

const { Router } = require('express');
const multer = require('multer');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const accountController = require('../controllers/account.controller');
const signupController = require('../controllers/signup.controller');
const {
  createAccountSchema,
  updateAccountSchema,
  completeSignupSchema,
  listAccountsQuerySchema,
  idParamSchema,
} = require('../utils/validators');

const router = Router();

// All account routes require authentication
router.use(extractUser);

// ─── Embedded Signup ────────────────────────────────────────────────────────
router.post(
  '/signup/complete',
  validate(completeSignupSchema),
  signupController.completeSignup,
);

// ─── Account CRUD ───────────────────────────────────────────────────────────
router.post(
  '/',
  validate(createAccountSchema),
  accountController.createAccount,
);

router.get(
  '/',
  validate(listAccountsQuerySchema, 'query'),
  accountController.listAccounts,
);

router.get(
  '/:id',
  validate(idParamSchema, 'params'),
  accountController.getAccount,
);

router.put(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateAccountSchema),
  accountController.updateAccount,
);

router.delete(
  '/:id',
  validate(idParamSchema, 'params'),
  accountController.deleteAccount,
);

// ─── Account actions ────────────────────────────────────────────────────────
router.post(
  '/:id/test',
  validate(idParamSchema, 'params'),
  accountController.testConnection,
);

router.post(
  '/:id/subscribe-app',
  validate(idParamSchema, 'params'),
  accountController.subscribeApp,
);

module.exports = router;
