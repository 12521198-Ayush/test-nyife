'use strict';

const { Router } = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const planRoutes = require('./plan.routes');
const couponRoutes = require('./coupon.routes');
const settingRoutes = require('./setting.routes');
const emailTemplateRoutes = require('./emailTemplate.routes');
const translationRoutes = require('./translation.routes');
const analyticsRoutes = require('./analytics.routes');
const auditLogRoutes = require('./auditLog.routes');

const router = Router();

// Mount sub-routers
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/plans', planRoutes);
router.use('/coupons', couponRoutes);
router.use('/settings', settingRoutes);
router.use('/email-templates', emailTemplateRoutes);
router.use('/translations', translationRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/audit-logs', auditLogRoutes);

// Health check
router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'admin-service',
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
