'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/auth');
const analyticsRoutes = require('./analytics.routes');

const router = Router();

// All analytics routes require authentication
router.use(extractUser);

router.use('/analytics', analyticsRoutes);

module.exports = router;
