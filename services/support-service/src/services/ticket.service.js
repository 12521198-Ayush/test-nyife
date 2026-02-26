'use strict';

const { Op } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const {
  createLogger,
  NotFoundError,
  ValidationError,
  ForbiddenError,
} = require('../../../../shared');
const db = require('../models');
const { generateTicketNumber } = require('./ticketNumber.service');
const { publishEvent } = require('../kafka/producers');

const logger = createLogger('support-service:ticket-service');

const { Ticket, TicketMessage, TicketAttachment } = db;

// ─── Create Ticket ──────────────────────────────────────────────────────────
async function create(userId, organizationId, data) {
  const ticketNumber = await generateTicketNumber();

  const ticket = await Ticket.create({
    id: uuidv4(),
    organizationId,
    userId,
    ticketNumber,
    subject: data.subject,
    category: data.category || 'other',
    priority: data.priority || 'normal',
    status: 'open',
  });

  // Create the initial message
  const message = await TicketMessage.create({
    id: uuidv4(),
    ticketId: ticket.id,
    senderId: userId,
    senderType: 'user',
    content: data.content,
    isInternal: false,
  });

  // Update lastReplyAt
  await ticket.update({
    lastReplyAt: new Date(),
    lastReplyBy: 'user',
  });

  logger.info('Ticket created', { ticketId: ticket.id, ticketNumber, userId, organizationId });

  // Publish Kafka event
  await publishEvent('ticket.created', ticket.id, {
    ticketId: ticket.id,
    ticketNumber,
    organizationId,
    userId,
    subject: ticket.subject,
    category: ticket.category,
    priority: ticket.priority,
  });

  return { ...ticket.toJSON(), messages: [message.toJSON()] };
}

// ─── List User Tickets ──────────────────────────────────────────────────────
async function list(userId, organizationId, filters = {}, page = 1, limit = 20) {
  const where = {
    userId,
    organizationId,
  };

  if (filters.status) where.status = filters.status;
  if (filters.category) where.category = filters.category;
  if (filters.priority) where.priority = filters.priority;
  if (filters.search) {
    where[Op.or] = [
      { subject: { [Op.like]: `%${filters.search}%` } },
      { ticketNumber: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await Ticket.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });

  return { tickets: rows, total: count, page, limit };
}

// ─── Get Ticket Detail ──────────────────────────────────────────────────────
async function getDetail(ticketId, userId, isSuperAdmin = false) {
  const ticket = await Ticket.findByPk(ticketId, {
    include: [
      {
        model: TicketMessage,
        as: 'messages',
        order: [['createdAt', 'ASC']],
      },
      {
        model: TicketAttachment,
        as: 'attachments',
      },
    ],
    order: [
      [{ model: TicketMessage, as: 'messages' }, 'createdAt', 'ASC'],
    ],
  });

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  // Check access: user must own the ticket or be super admin
  if (!isSuperAdmin && ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  // Filter out internal notes if the requester is not an admin
  if (!isSuperAdmin) {
    const filteredMessages = ticket.messages.filter((m) => !m.isInternal);
    const result = ticket.toJSON();
    result.messages = filteredMessages.map((m) => m.toJSON ? m.toJSON() : m);
    return result;
  }

  return ticket;
}

// ─── Update Ticket ──────────────────────────────────────────────────────────
async function update(ticketId, userId, data) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  if (ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  if (!['open', 'waiting_on_customer', 'waiting_on_support'].includes(ticket.status)) {
    throw new ValidationError('Ticket can only be updated when open or waiting');
  }

  await ticket.update(data);
  logger.info('Ticket updated', { ticketId, userId, updates: Object.keys(data) });

  return ticket;
}

// ─── Add Message ────────────────────────────────────────────────────────────
async function addMessage(ticketId, userId, senderType, content, attachmentFiles = [], isInternal = false) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  // User access check (admins can reply to any ticket)
  if (senderType === 'user' && ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  if (['closed'].includes(ticket.status)) {
    throw new ValidationError('Cannot add messages to a closed ticket');
  }

  // Build attachments JSON
  let attachmentsJson = null;
  if (attachmentFiles && attachmentFiles.length > 0) {
    attachmentsJson = attachmentFiles.map((f) => ({
      name: f.originalname,
      url: `/uploads/${f.filename}`,
      type: f.mimetype,
      size: f.size,
    }));
  }

  const message = await TicketMessage.create({
    id: uuidv4(),
    ticketId,
    senderId: userId,
    senderType,
    content,
    attachments: attachmentsJson,
    isInternal,
  });

  // Save attachment records
  if (attachmentFiles && attachmentFiles.length > 0) {
    const attachmentRecords = attachmentFiles.map((f) => ({
      id: uuidv4(),
      ticketId,
      messageId: message.id,
      fileName: f.originalname,
      fileUrl: `/uploads/${f.filename}`,
      fileType: f.mimetype,
      fileSize: f.size,
      uploadedBy: userId,
    }));
    await TicketAttachment.bulkCreate(attachmentRecords);
  }

  // Update ticket status and last reply
  const updateData = {
    lastReplyAt: new Date(),
    lastReplyBy: senderType,
  };

  if (senderType === 'admin' && !isInternal) {
    updateData.status = 'waiting_on_customer';
  } else if (senderType === 'user') {
    updateData.status = 'waiting_on_support';
  }

  await ticket.update(updateData);

  logger.info('Message added to ticket', {
    ticketId,
    messageId: message.id,
    senderType,
    isInternal,
  });

  // Publish Kafka event
  if (!isInternal) {
    await publishEvent('ticket.replied', ticket.id, {
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      organizationId: ticket.organizationId,
      userId: ticket.userId,
      messageId: message.id,
      senderType,
      senderUserId: userId,
    });
  }

  return message;
}

// ─── Close Ticket ───────────────────────────────────────────────────────────
async function close(ticketId, userId) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  if (ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  if (ticket.status === 'closed') {
    throw new ValidationError('Ticket is already closed');
  }

  await ticket.update({
    status: 'closed',
    closedAt: new Date(),
  });

  logger.info('Ticket closed by user', { ticketId, userId });

  await publishEvent('ticket.closed', ticket.id, {
    ticketId: ticket.id,
    ticketNumber: ticket.ticketNumber,
    organizationId: ticket.organizationId,
    userId,
    closedBy: 'user',
  });

  return ticket;
}

// ─── Reopen Ticket ──────────────────────────────────────────────────────────
async function reopen(ticketId, userId) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  if (ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  if (!['closed', 'resolved'].includes(ticket.status)) {
    throw new ValidationError('Only closed or resolved tickets can be reopened');
  }

  await ticket.update({
    status: 'open',
    closedAt: null,
    resolvedAt: null,
  });

  logger.info('Ticket reopened', { ticketId, userId });

  return ticket;
}

// ─── Rate Ticket ────────────────────────────────────────────────────────────
async function rate(ticketId, userId, rating, comment) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  if (ticket.userId !== userId) {
    throw new ForbiddenError('You do not have access to this ticket');
  }

  if (!['resolved', 'closed'].includes(ticket.status)) {
    throw new ValidationError('Can only rate resolved or closed tickets');
  }

  if (ticket.rating) {
    throw new ValidationError('Ticket has already been rated');
  }

  await ticket.update({
    rating,
    ratingComment: comment || null,
  });

  logger.info('Ticket rated', { ticketId, userId, rating });

  return ticket;
}

// ─── Admin: List All Tickets ────────────────────────────────────────────────
async function listAll(filters = {}, page = 1, limit = 20) {
  const where = {};

  if (filters.status) where.status = filters.status;
  if (filters.category) where.category = filters.category;
  if (filters.priority) where.priority = filters.priority;
  if (filters.organizationId) where.organizationId = filters.organizationId;
  if (filters.assignedAdminId) where.assignedAdminId = filters.assignedAdminId;
  if (filters.search) {
    where[Op.or] = [
      { subject: { [Op.like]: `%${filters.search}%` } },
      { ticketNumber: { [Op.like]: `%${filters.search}%` } },
    ];
  }

  const offset = (page - 1) * limit;

  const { rows, count } = await Ticket.findAndCountAll({
    where,
    order: [
      ['priority', 'DESC'],
      ['createdAt', 'DESC'],
    ],
    limit,
    offset,
  });

  return { tickets: rows, total: count, page, limit };
}

// ─── Admin: Assign Ticket ───────────────────────────────────────────────────
async function assign(ticketId, adminId) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  await ticket.update({
    assignedAdminId: adminId,
    status: ticket.status === 'open' ? 'in_progress' : ticket.status,
  });

  logger.info('Ticket assigned', { ticketId, adminId });

  return ticket;
}

// ─── Admin: Update Status ───────────────────────────────────────────────────
async function updateStatus(ticketId, status) {
  const ticket = await Ticket.findByPk(ticketId);

  if (!ticket) {
    throw new NotFoundError('Ticket not found');
  }

  const updateData = { status };

  if (status === 'resolved') {
    updateData.resolvedAt = new Date();
    await publishEvent('ticket.resolved', ticket.id, {
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      organizationId: ticket.organizationId,
      userId: ticket.userId,
    });
  }

  if (status === 'closed') {
    updateData.closedAt = new Date();
    await publishEvent('ticket.closed', ticket.id, {
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      organizationId: ticket.organizationId,
      userId: ticket.userId,
      closedBy: 'admin',
    });
  }

  await ticket.update(updateData);

  logger.info('Ticket status updated by admin', { ticketId, status });

  return ticket;
}

module.exports = {
  create,
  list,
  getDetail,
  update,
  addMessage,
  close,
  reopen,
  rate,
  listAll,
  assign,
  updateStatus,
};
