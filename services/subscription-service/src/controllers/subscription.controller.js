'use strict';

const { createLogger, success, created, paginated } = require('../../../../shared');
const SubscriptionService = require('../services/subscription.service');
const db = require('../models');

const logger = createLogger('subscription-service:subscription-controller');
const subscriptionService = new SubscriptionService(db);

/**
 * POST / — Purchase a new subscription
 */
async function purchase(req, res, next) {
  try {
    const { planId, organizationId, couponCode, provider } = req.body;
    const userId = req.user.id;

    const result = await subscriptionService.purchase({
      userId,
      planId,
      organizationId,
      couponCode,
      provider,
    });

    if (result.isFree) {
      return created(res, result.subscription, 'Free subscription activated');
    }

    return created(res, {
      subscription: result.subscription,
      paymentUrl: result.paymentUrl,
      paymentIntent: result.paymentIntent,
    }, 'Subscription purchase initiated — complete payment to activate');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET / — Get current active subscription
 */
async function getCurrent(req, res, next) {
  try {
    const userId = req.user.id;
    const organizationId = req.query.organizationId;

    const subscription = await subscriptionService.getCurrentSubscription(userId, organizationId);
    return success(res, subscription, subscription ? 'Current subscription fetched' : 'No active subscription');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /history — Get subscription history
 */
async function getHistory(req, res, next) {
  try {
    const userId = req.user.id;
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;

    const { subscriptions, total } = await subscriptionService.getHistory(userId, page, limit);
    return paginated(res, subscriptions, total, page, limit, 'Subscription history fetched');
  } catch (err) {
    return next(err);
  }
}

/**
 * PUT /:id/cancel — Cancel a subscription
 */
async function cancel(req, res, next) {
  try {
    const subscription = await subscriptionService.cancelSubscription(req.params.id, req.user.id);
    return success(res, subscription, 'Subscription cancelled successfully');
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /:id/upgrade — Upgrade to a new plan
 */
async function upgrade(req, res, next) {
  try {
    const { newPlanId, provider } = req.body;
    const result = await subscriptionService.upgradeSubscription(
      req.params.id,
      req.user.id,
      newPlanId,
      provider,
    );

    return created(res, {
      subscription: result.subscription,
      paymentUrl: result.paymentUrl,
      paymentIntent: result.paymentIntent,
    }, 'Subscription upgrade initiated');
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /limits — Get current limits for user's subscription
 */
async function getLimits(req, res, next) {
  try {
    const userId = req.user.id;
    const organizationId = req.query.organizationId;

    const limits = await subscriptionService.getAllLimits(userId, organizationId);
    return success(res, limits, limits ? 'Limits fetched' : 'No active subscription');
  } catch (err) {
    return next(err);
  }
}

module.exports = { purchase, getCurrent, getHistory, cancel, upgrade, getLimits };
