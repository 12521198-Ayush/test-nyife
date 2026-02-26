'use strict';

const { Router } = require('express');
const analyticsCtrl = require('../controllers/analytics.controller');
const {
  validateQuery,
  dashboardQuery,
  messagesQuery,
  campaignsQuery,
  contactsQuery,
  conversationsQuery,
  agentsQuery,
  walletQuery,
  exportQuery,
} = require('../utils/validators');

const router = Router();

// GET /dashboard — overview metrics
router.get('/dashboard', validateQuery(dashboardQuery), analyticsCtrl.getDashboard);

// GET /messages — message analytics with date range and groupBy
router.get('/messages', validateQuery(messagesQuery), analyticsCtrl.getMessageAnalytics);

// GET /campaigns — campaign performance metrics
router.get('/campaigns', validateQuery(campaignsQuery), analyticsCtrl.getCampaignAnalytics);

// GET /contacts — contact growth over time
router.get('/contacts', validateQuery(contactsQuery), analyticsCtrl.getContactAnalytics);

// GET /conversations — conversation analytics
router.get('/conversations', validateQuery(conversationsQuery), analyticsCtrl.getConversationAnalytics);

// GET /agents — agent performance analytics
router.get('/agents', validateQuery(agentsQuery), analyticsCtrl.getAgentAnalytics);

// GET /wallet — wallet/spending analytics
router.get('/wallet', validateQuery(walletQuery), analyticsCtrl.getWalletAnalytics);

// GET /export — CSV export
router.get('/export', validateQuery(exportQuery), analyticsCtrl.exportCSV);

module.exports = router;
