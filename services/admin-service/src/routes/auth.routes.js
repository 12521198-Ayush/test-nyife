'use strict';

const { Router } = require('express');
const authController = require('../controllers/auth.controller');
const { adminAuth } = require('../middlewares/adminAuth');
const { validate, loginSchema, refreshSchema, updateProfileSchema } = require('../utils/validators');

const router = Router();

// Public routes
router.post('/login', validate(loginSchema), authController.login);
router.post('/refresh', validate(refreshSchema), authController.refresh);

// Protected routes
router.post('/logout', adminAuth, authController.logout);
router.get('/me', adminAuth, authController.getProfile);
router.put('/me', adminAuth, validate(updateProfileSchema), authController.updateProfile);

module.exports = router;
