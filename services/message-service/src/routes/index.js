'use strict';

const { Router } = require('express');
const messageRoutes = require('./message.routes');

const router = Router();

router.use('/messages', messageRoutes);

module.exports = router;
