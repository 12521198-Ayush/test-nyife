'use strict';

const { Router } = require('express');
const auditLogController = require('../controllers/auditLog.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const { validate, listAuditLogsSchema } = require('../utils/validators');

const router = Router();

// All routes require admin auth — only super_admin or users with analytics.view
router.use(adminAuth, checkPermission('analytics.view'));

router.get('/', validate(listAuditLogsSchema, 'query'), auditLogController.listAuditLogs);

module.exports = router;
