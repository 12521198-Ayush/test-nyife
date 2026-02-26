'use strict';

const { Router } = require('express');
const authRoutes = require('./auth.routes');
const oauthRoutes = require('./oauth.routes');

const router = Router();

// Mount sub-routers
router.use('/', authRoutes);
router.use('/oauth', oauthRoutes);

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'auth-service', timestamp: new Date().toISOString() });
});

module.exports = router;
