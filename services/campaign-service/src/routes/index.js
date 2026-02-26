'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const campaignRoutes = require('./campaign.routes');

const router = Router();

// All campaign routes require authentication
router.use(extractUser);

router.use('/campaigns', campaignRoutes);

module.exports = router;
