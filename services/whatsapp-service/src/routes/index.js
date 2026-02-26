'use strict';

const { Router } = require('express');
const accountRoutes = require('./account.routes');
const profileRoutes = require('./profile.routes');

const router = Router();

// Account management (includes signup)
router.use('/accounts', accountRoutes);

// Business profile (mounted under /accounts/:id/profile via profile routes)
router.use('/accounts', profileRoutes);

module.exports = router;
