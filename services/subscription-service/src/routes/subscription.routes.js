'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  purchaseSchema,
  upgradeSchema,
  paginationQuery,
  currentSubscriptionQuery,
  limitsQuery,
  subscriptionIdParam,
} = require('../utils/validators');
const {
  purchase,
  getCurrent,
  getHistory,
  cancel,
  upgrade,
  getLimits,
} = require('../controllers/subscription.controller');

const router = Router();

// All subscription routes require authentication
router.use(extractUser);

// POST / — Purchase a new subscription
router.post('/', validate(purchaseSchema), purchase);

// GET / — Get current active subscription
router.get('/', validate(currentSubscriptionQuery, 'query'), getCurrent);

// GET /history — Get subscription history
router.get('/history', validate(paginationQuery, 'query'), getHistory);

// GET /limits — Get current plan limits
router.get('/limits', validate(limitsQuery, 'query'), getLimits);

// PUT /:id/cancel — Cancel a subscription
router.put('/:id/cancel', validate(subscriptionIdParam, 'params'), cancel);

// POST /:id/upgrade — Upgrade subscription
router.post('/:id/upgrade', validate(subscriptionIdParam, 'params'), validate(upgradeSchema), upgrade);

module.exports = router;
