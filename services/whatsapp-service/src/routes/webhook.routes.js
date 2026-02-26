'use strict';

const { Router } = require('express');
const webhookController = require('../controllers/webhook.controller');

const router = Router();

// ─── Webhook routes — PUBLIC, no auth required ──────────────────────────────

// Meta webhook verification (GET)
router.get('/meta', webhookController.verify);

// Meta webhook event receiver (POST)
// NOTE: express.raw() is applied in app.js BEFORE json parser for this route.
// The raw body (Buffer) is available as req.body for signature verification.
router.post('/meta', webhookController.handler);

module.exports = router;
