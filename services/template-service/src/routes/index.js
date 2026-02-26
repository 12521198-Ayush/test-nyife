'use strict';

const { Router } = require('express');
const templateRoutes = require('./template.routes');

const router = Router();

router.use('/templates', templateRoutes);

module.exports = router;
