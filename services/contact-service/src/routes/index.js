'use strict';

const { Router } = require('express');
const contactRoutes = require('./contact.routes');
const tagRoutes = require('./tag.routes');
const groupRoutes = require('./group.routes');

const router = Router();

// Contact management
router.use('/', contactRoutes);

// Tag management
router.use('/tags', tagRoutes);

// Group management
router.use('/groups', groupRoutes);

module.exports = router;
