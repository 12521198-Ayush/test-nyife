'use strict';

const { Router } = require('express');
const planController = require('../controllers/plan.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const {
  validate,
  createPlanSchema,
  updatePlanSchema,
  listSubscriptionsSchema,
  modifySubscriptionSchema,
} = require('../utils/validators');

const router = Router();

// All routes require admin auth
router.use(adminAuth);

// Plans
router.get('/', checkPermission('plans.manage'), planController.listPlans);
router.post('/', checkPermission('plans.manage'), validate(createPlanSchema), planController.createPlan);
router.put('/:id', checkPermission('plans.manage'), validate(updatePlanSchema), planController.updatePlan);
router.delete('/:id', checkPermission('plans.manage'), planController.deletePlan);

// Subscriptions
router.get('/subscriptions', checkPermission('plans.manage'), validate(listSubscriptionsSchema, 'query'), planController.listSubscriptions);
router.put('/subscriptions/:id', checkPermission('plans.manage'), validate(modifySubscriptionSchema), planController.modifySubscription);

module.exports = router;
