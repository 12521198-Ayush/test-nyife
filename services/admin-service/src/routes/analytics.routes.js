'use strict';

const { Router } = require('express');
const analyticsController = require('../controllers/analytics.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const { validate, dateRangeSchema } = require('../utils/validators');

const router = Router();

// All routes require admin auth + analytics.view
router.use(adminAuth, checkPermission('analytics.view'));

router.get('/overview', analyticsController.getOverview);
router.get('/revenue', validate(dateRangeSchema, 'query'), analyticsController.getRevenue);
router.get('/users', validate(dateRangeSchema, 'query'), analyticsController.getUsers);
router.get('/messages', validate(dateRangeSchema, 'query'), analyticsController.getMessages);

module.exports = router;
