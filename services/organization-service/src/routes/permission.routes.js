'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const { checkPermissionQuerySchema } = require('../utils/validators');
const permissionController = require('../controllers/permission.controller');

const router = Router();

// GET /permissions — public list of resources+actions (for RBAC UI)
router.get('/', permissionController.listResources);

// GET /permissions/check — used by gateway; validates query params
router.get('/check', validate(checkPermissionQuerySchema, 'query'), permissionController.checkPermission);

module.exports = router;
