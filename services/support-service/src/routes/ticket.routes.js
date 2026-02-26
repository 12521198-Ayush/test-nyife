'use strict';

const { Router } = require('express');
const ticketCtrl = require('../controllers/ticket.controller');
const { requireSuperAdmin } = require('../middlewares/auth');
const { uploadAttachments } = require('../middlewares/upload');
const {
  validate,
  validateQuery,
  createTicketSchema,
  updateTicketSchema,
  addMessageSchema,
  adminMessageSchema,
  rateTicketSchema,
  assignTicketSchema,
  updateStatusSchema,
  listTicketsQuery,
  adminListQuery,
} = require('../utils/validators');

const router = Router();

// ─── User Routes ────────────────────────────────────────────────────────────

// GET /  — list user's tickets
router.get('/', validateQuery(listTicketsQuery), ticketCtrl.listTickets);

// POST / — create ticket
router.post('/', validate(createTicketSchema), ticketCtrl.createTicket);

// GET /:id — ticket detail with messages
router.get('/:id', ticketCtrl.getTicketDetail);

// PUT /:id — update subject/category/priority
router.put('/:id', validate(updateTicketSchema), ticketCtrl.updateTicket);

// POST /:id/messages — add message/reply
router.post(
  '/:id/messages',
  uploadAttachments.array('attachments', 5),
  validate(addMessageSchema),
  ticketCtrl.addMessage,
);

// PUT /:id/close — user closes ticket
router.put('/:id/close', ticketCtrl.closeTicket);

// PUT /:id/reopen — reopen closed ticket
router.put('/:id/reopen', ticketCtrl.reopenTicket);

// PUT /:id/rate — submit rating
router.put('/:id/rate', validate(rateTicketSchema), ticketCtrl.rateTicket);

// ─── Admin Routes ───────────────────────────────────────────────────────────

// GET /admin/all — list ALL tickets across orgs
router.get('/admin/all', requireSuperAdmin, validateQuery(adminListQuery), ticketCtrl.adminListAll);

// GET /admin/:id — admin get ticket detail (includes internal notes)
router.get('/admin/:id', requireSuperAdmin, ticketCtrl.adminGetTicketDetail);

// PUT /admin/:id/assign — assign to admin
router.put('/admin/:id/assign', requireSuperAdmin, validate(assignTicketSchema), ticketCtrl.adminAssignTicket);

// PUT /admin/:id/status — change status
router.put('/admin/:id/status', requireSuperAdmin, validate(updateStatusSchema), ticketCtrl.adminUpdateStatus);

// POST /admin/:id/messages — admin reply (can be internal)
router.post(
  '/admin/:id/messages',
  requireSuperAdmin,
  uploadAttachments.array('attachments', 5),
  validate(adminMessageSchema),
  ticketCtrl.adminAddMessage,
);

module.exports = router;
