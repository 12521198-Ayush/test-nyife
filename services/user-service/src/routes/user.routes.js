'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { updateProfileSchema, updateSettingsSchema } = require('../utils/validators');
const userController = require('../controllers/user.controller');

const router = Router();

// All routes require authenticated user (userId from gateway header)
router.use(extractUser);

// Profile
router.get('/profile', userController.getProfile);
router.put('/profile', validate(updateProfileSchema), userController.updateProfile);
router.post('/profile/avatar', userController.uploadAvatar);

// Settings
router.get('/settings', userController.getSettings);
router.put('/settings', validate(updateSettingsSchema), userController.updateSettings);

module.exports = router;
