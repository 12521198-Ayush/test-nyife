'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const {
  createWebhookSchema,
  updateWebhookSchema,
  paginationSchema,
} = require('../utils/validators');
const webhookController = require('../controllers/webhook.controller');

const router = Router();

router.get('/', validate(paginationSchema, 'query'), webhookController.listWebhooks);
router.post('/', validate(createWebhookSchema), webhookController.createWebhook);
router.get('/:id', webhookController.getWebhook);
router.put('/:id', validate(updateWebhookSchema), webhookController.updateWebhook);
router.delete('/:id', webhookController.deleteWebhook);
router.get('/:id/calls', validate(paginationSchema, 'query'), webhookController.listCalls);

module.exports = router;
