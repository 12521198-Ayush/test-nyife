'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const conversationRoutes = require('./conversation.routes');
const quickReplyRoutes = require('./quickReply.routes');

const router = Router();

// All chat routes require authentication
router.use(extractUser);

router.use('/chat/conversations', conversationRoutes);
router.use('/chat/quick-replies', quickReplyRoutes);

module.exports = router;
