'use strict';

const { Router } = require('express');
const orgRoutes = require('./org.routes');
const roleRoutes = require('./role.routes');
const permissionRoutes = require('./permission.routes');

const router = Router();

// Mount sub-routes
router.use('/organizations', orgRoutes);
router.use('/roles', roleRoutes);
router.use('/permissions', permissionRoutes);

module.exports = router;
