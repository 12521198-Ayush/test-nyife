'use strict';

const { Router } = require('express');
const planRoutes = require('./plan.routes');
const subscriptionRoutes = require('./subscription.routes');
const couponRoutes = require('./coupon.routes');

const router = Router();

// Mount sub-routers
router.use('/plans', planRoutes);
router.use('/', subscriptionRoutes);
router.use('/coupons', couponRoutes);

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'subscription-service', timestamp: new Date().toISOString() });
});

module.exports = router;
