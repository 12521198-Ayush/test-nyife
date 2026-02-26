'use strict';

const { Router } = require('express');
const multer = require('multer');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const {
  sendMessageSchema,
  sendTemplateMessageSchema,
  getConversationSchema,
  markReadSchema,
} = require('../utils/validators');
const messageController = require('../controllers/message.controller');

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 64 * 1024 * 1024 } });

// All routes require authenticated user
router.use(extractUser);

// POST /send — send message (all types)
router.post(
  '/send',
  validate(sendMessageSchema),
  messageController.sendMessage,
);

// POST /send-template — send template message
router.post(
  '/send-template',
  validate(sendTemplateMessageSchema),
  messageController.sendTemplateMessage,
);

// GET /conversations/:contactId — get messages for a contact (paginated)
router.get(
  '/conversations/:contactId',
  validate(getConversationSchema, 'query'),
  messageController.getConversation,
);

// PUT /:id/read — mark message as read
router.put(
  '/:id/read',
  messageController.markAsRead,
);

// POST /media/upload — upload media to Meta
router.post(
  '/media/upload',
  upload.single('file'),
  messageController.uploadMedia,
);

module.exports = router;
