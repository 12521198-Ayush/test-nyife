'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/auth');
const ticketRoutes = require('./ticket.routes');

const router = Router();

// All support routes require authentication
router.use(extractUser);

router.use('/support', ticketRoutes);

module.exports = router;
