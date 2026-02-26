'use strict';

const { Router } = require('express');
const walletRoutes = require('./wallet.routes');

const router = Router();

// Mount wallet sub-router
router.use('/', walletRoutes);

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'wallet-service', timestamp: new Date().toISOString() });
});

module.exports = router;
