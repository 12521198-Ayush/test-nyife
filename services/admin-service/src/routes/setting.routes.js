'use strict';

const { Router } = require('express');
const settingController = require('../controllers/setting.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { checkPermission } = require('../middlewares/permission');
const { validate, updateSettingsSchema } = require('../utils/validators');

const router = Router();

// Public settings — NO auth required
router.get('/public', settingController.getPublicSettings);

// Protected routes
router.get('/', adminAuth, checkPermission('settings.manage'), settingController.getAllSettings);
router.get('/:category', adminAuth, checkPermission('settings.manage'), settingController.getSettingsByCategory);
router.put('/:category', adminAuth, checkPermission('settings.manage'), validate(updateSettingsSchema), settingController.updateSettings);

module.exports = router;
