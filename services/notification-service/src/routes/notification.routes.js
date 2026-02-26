'use strict';

const { Router } = require('express');
const { extractUser } = require('../middlewares/extractUser.middleware');
const { validate } = require('../middlewares/validate.middleware');
const { paginationSchema, updatePreferencesSchema } = require('../utils/validators');
const ctrl = require('../controllers/notification.controller');

const router = Router();

// All notification routes require authentication
router.use(extractUser);

// GET /  — list paginated notifications
router.get('/', validate(paginationSchema, 'query'), ctrl.list);

// GET /unread-count
router.get('/unread-count', ctrl.getUnreadCount);

// GET /preferences
router.get('/preferences', ctrl.getPreferences);

// PUT /mark-all-read  — must be before /:id routes
router.put('/mark-all-read', ctrl.markAllRead);

// PUT /preferences
router.put('/preferences', validate(updatePreferencesSchema, 'body'), ctrl.updatePreferences);

// DELETE /clear-all  — must be before /:id routes
router.delete('/clear-all', ctrl.clearAll);

// PUT /:id/read
router.put('/:id/read', ctrl.markRead);

// DELETE /:id
router.delete('/:id', ctrl.remove);

module.exports = router;
