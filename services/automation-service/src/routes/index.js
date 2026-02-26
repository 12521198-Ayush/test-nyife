'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const automationRoutes = require('./automation.routes');
const workflowRoutes = require('./workflow.routes');
const webhookRoutes = require('./webhook.routes');

const router = Router();

// All routes require authentication
router.use(extractUser);

router.use('/automations', automationRoutes);
router.use('/workflows', workflowRoutes);
router.use('/webhooks', webhookRoutes);

module.exports = router;
