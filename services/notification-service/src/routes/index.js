'use strict';

const { Router } = require('express');
const notificationRoutes = require('./notification.routes');

const router = Router();

router.use('/notifications', notificationRoutes);

module.exports = router;
