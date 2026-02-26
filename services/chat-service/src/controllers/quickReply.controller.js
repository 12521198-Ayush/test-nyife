'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const quickReplyService = require('../services/quickReply.service');

const logger = createLogger('chat-service:quick-reply-controller');

/**
 * GET /quick-replies — list quick replies
 */
async function listQuickReplies(req, res, next) {
  try {
    const { category, search, page, limit } = req.query;
    const { quickReplies, total } = await quickReplyService.listQuickReplies(
      req.user.organizationId,
      { category, search },
      page,
      limit,
    );
    return paginated(res, quickReplies, total, page, limit, 'Quick replies retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /quick-replies/:id — get single quick reply
 */
async function getQuickReply(req, res, next) {
  try {
    const quickReply = await quickReplyService.getQuickReplyById(
      req.params.id,
      req.user.organizationId,
    );
    return success(res, quickReply, 'Quick reply retrieved');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /quick-replies — create quick reply
 */
async function createQuickReply(req, res, next) {
  try {
    const quickReply = await quickReplyService.createQuickReply(
      req.user.organizationId,
      req.user.id,
      req.body,
    );
    return created(res, quickReply, 'Quick reply created');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /quick-replies/:id — update quick reply
 */
async function updateQuickReply(req, res, next) {
  try {
    const quickReply = await quickReplyService.updateQuickReply(
      req.params.id,
      req.user.organizationId,
      req.body,
    );
    return success(res, quickReply, 'Quick reply updated');
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /quick-replies/:id — delete quick reply
 */
async function deleteQuickReply(req, res, next) {
  try {
    await quickReplyService.deleteQuickReply(req.params.id, req.user.organizationId);
    return success(res, null, 'Quick reply deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listQuickReplies,
  getQuickReply,
  createQuickReply,
  updateQuickReply,
  deleteQuickReply,
};
