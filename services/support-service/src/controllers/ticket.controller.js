'use strict';

const {
  createLogger,
  response: { success, created, paginated },
} = require('../../../../shared');
const ticketService = require('../services/ticket.service');
const { emitTicketUpdated, emitNewTicketReply } = require('../socket');

const logger = createLogger('support-service:ticket-controller');

// ─── User Routes ────────────────────────────────────────────────────────────

/**
 * GET / — List user's tickets.
 */
async function listTickets(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;
    const { page, limit, status, category, priority, search } = req.query;

    const result = await ticketService.list(
      userId,
      organizationId,
      { status, category, priority, search },
      page,
      limit,
    );

    return paginated(res, result.tickets, result.total, result.page, result.limit, 'Tickets retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST / — Create a new ticket.
 */
async function createTicket(req, res, next) {
  try {
    const { id: userId, organizationId } = req.user;
    const ticket = await ticketService.create(userId, organizationId, req.body);

    return created(res, ticket, 'Ticket created successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /:id — Get ticket detail with messages.
 */
async function getTicketDetail(req, res, next) {
  try {
    const { id: userId } = req.user;
    const ticket = await ticketService.getDetail(req.params.id, userId, false);

    return success(res, ticket, 'Ticket retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id — Update ticket (subject, category, priority).
 */
async function updateTicket(req, res, next) {
  try {
    const { id: userId } = req.user;
    const ticket = await ticketService.update(req.params.id, userId, req.body);

    const io = req.app.get('io');
    if (io) emitTicketUpdated(io, ticket);

    return success(res, ticket, 'Ticket updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/messages — Add message/reply to ticket.
 */
async function addMessage(req, res, next) {
  try {
    const { id: userId } = req.user;
    const { content } = req.body;

    const message = await ticketService.addMessage(
      req.params.id,
      userId,
      'user',
      content,
      req.files || [],
      false,
    );

    // Emit real-time event
    const io = req.app.get('io');
    if (io) {
      const ticket = await ticketService.getDetail(req.params.id, userId, false);
      emitNewTicketReply(io, ticket, message);
      emitTicketUpdated(io, ticket);
    }

    return created(res, message, 'Message added');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/close — User closes ticket.
 */
async function closeTicket(req, res, next) {
  try {
    const { id: userId } = req.user;
    const ticket = await ticketService.close(req.params.id, userId);

    const io = req.app.get('io');
    if (io) emitTicketUpdated(io, ticket);

    return success(res, ticket, 'Ticket closed');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/reopen — Reopen closed ticket.
 */
async function reopenTicket(req, res, next) {
  try {
    const { id: userId } = req.user;
    const ticket = await ticketService.reopen(req.params.id, userId);

    const io = req.app.get('io');
    if (io) emitTicketUpdated(io, ticket);

    return success(res, ticket, 'Ticket reopened');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/rate — Submit rating.
 */
async function rateTicket(req, res, next) {
  try {
    const { id: userId } = req.user;
    const { rating, comment } = req.body;
    const ticket = await ticketService.rate(req.params.id, userId, rating, comment);

    return success(res, ticket, 'Rating submitted');
  } catch (err) {
    return next(err);
  }
}

// ─── Admin Routes ───────────────────────────────────────────────────────────

/**
 * GET /admin/all — List ALL tickets across orgs.
 */
async function adminListAll(req, res, next) {
  try {
    const { page, limit, status, category, priority, organizationId, assignedAdminId, search } = req.query;

    const result = await ticketService.listAll(
      { status, category, priority, organizationId, assignedAdminId, search },
      page,
      limit,
    );

    return paginated(res, result.tickets, result.total, result.page, result.limit, 'All tickets retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /admin/:id/assign — Assign ticket to admin.
 */
async function adminAssignTicket(req, res, next) {
  try {
    const { adminId } = req.body;
    const ticket = await ticketService.assign(req.params.id, adminId);

    const io = req.app.get('io');
    if (io) emitTicketUpdated(io, ticket);

    return success(res, ticket, 'Ticket assigned');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /admin/:id/status — Change ticket status.
 */
async function adminUpdateStatus(req, res, next) {
  try {
    const { status } = req.body;
    const ticket = await ticketService.updateStatus(req.params.id, status);

    const io = req.app.get('io');
    if (io) emitTicketUpdated(io, ticket);

    return success(res, ticket, 'Ticket status updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /admin/:id/messages — Admin reply (can be internal).
 */
async function adminAddMessage(req, res, next) {
  try {
    const { id: adminId } = req.user;
    const { content, isInternal } = req.body;

    const message = await ticketService.addMessage(
      req.params.id,
      adminId,
      'admin',
      content,
      req.files || [],
      isInternal || false,
    );

    // Emit real-time event (skip for internal notes)
    if (!isInternal) {
      const io = req.app.get('io');
      if (io) {
        const ticket = await ticketService.getDetail(req.params.id, adminId, true);
        emitNewTicketReply(io, ticket, message);
        emitTicketUpdated(io, ticket);
      }
    }

    return created(res, message, isInternal ? 'Internal note added' : 'Admin reply added');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /admin/:id — Admin get ticket detail (includes internal notes).
 */
async function adminGetTicketDetail(req, res, next) {
  try {
    const { id: adminId } = req.user;
    const ticket = await ticketService.getDetail(req.params.id, adminId, true);

    return success(res, ticket, 'Ticket retrieved');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTickets,
  createTicket,
  getTicketDetail,
  updateTicket,
  addMessage,
  closeTicket,
  reopenTicket,
  rateTicket,
  adminListAll,
  adminAssignTicket,
  adminUpdateStatus,
  adminAddMessage,
  adminGetTicketDetail,
};
