'use strict';

const { Router } = require('express');
const paymentRoutes = require('./payment.routes');

const router = Router();

router.use('/', paymentRoutes);

module.exports = router;
