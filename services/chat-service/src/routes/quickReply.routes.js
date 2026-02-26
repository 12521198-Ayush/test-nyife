'use strict';

const { Router } = require('express');
const { validate } = require('../middlewares/validate.middleware');
const {
  createQuickReplyBody,
  updateQuickReplyBody,
  quickReplyIdParam,
  listQuickRepliesQuery,
} = require('../utils/validators');
const quickReplyController = require('../controllers/quickReply.controller');

const router = Router();

// List quick replies
router.get(
  '/',
  validate(listQuickRepliesQuery, 'query'),
  quickReplyController.listQuickReplies,
);

// Get single quick reply
router.get(
  '/:id',
  validate(quickReplyIdParam, 'params'),
  quickReplyController.getQuickReply,
);

// Create quick reply
router.post(
  '/',
  validate(createQuickReplyBody, 'body'),
  quickReplyController.createQuickReply,
);

// Update quick reply
router.put(
  '/:id',
  validate(quickReplyIdParam, 'params'),
  validate(updateQuickReplyBody, 'body'),
  quickReplyController.updateQuickReply,
);

// Delete quick reply
router.delete(
  '/:id',
  validate(quickReplyIdParam, 'params'),
  quickReplyController.deleteQuickReply,
);

module.exports = router;
