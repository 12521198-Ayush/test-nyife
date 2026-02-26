'use strict';

const { Router } = require('express');
const userRoutes = require('./user.routes');
const apiTokenRoutes = require('./apiToken.routes');

const router = Router();

// Mount sub-routes
router.use('/', userRoutes);
router.use('/api-tokens', apiTokenRoutes);

module.exports = router;
