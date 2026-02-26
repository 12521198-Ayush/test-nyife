'use strict';

const { v4: uuidv4 } = require('uuid');
const { Op } = require('sequelize');
const axios = require('axios');
const {
  createLogger,
  NotFoundError,
  ValidationError,
  ConflictError,
  PlanLimitError,
  SubscriptionStatus,
} = require('../../../../shared');
const { getRedisClient } = require('../config/redis');
const CouponService = require('./coupon.service');
const InvoiceService = require('./invoice.service');
const PlanService = require('./plan.service');

const logger = createLogger('subscription-service:subscription-service');

const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3006';

class SubscriptionService {
  constructor(models) {
    this.Subscription = models.Subscription;
    this.Plan = models.Plan;
    this.models = models;
    this.redis = getRedisClient();
    this.couponService = new CouponService(models);
    this.invoiceService = new InvoiceService(models);
    this.planService = new PlanService(models);
  }

  /**
   * Purchase a new subscription.
   * Calculates price, applies coupon, calculates tax, creates pending subscription,
   * calls payment-service to create intent, and returns payment URL.
   */
  async purchase({ userId, planId, organizationId, couponCode, provider = 'razorpay' }) {
    // 1. Fetch plan
    const plan = await this.planService.getPlanById(planId);
    if (!plan.isActive) {
      throw new ValidationError('Selected plan is not active');
    }

    // 2. Check for existing active subscription for this org
    const existing = await this.Subscription.findOne({
      where: {
        organizationId,
        status: { [Op.in]: ['active', 'pending'] },
      },
    });
    if (existing && existing.status === 'active') {
      throw new ConflictError('Organization already has an active subscription. Please upgrade instead.');
    }

    // 3. Calculate base amount
    let amount = Number(plan.price);
    let discountAmount = 0;
    let coupon = null;

    // 4. Apply coupon if provided
    if (couponCode) {
      const result = await this.couponService.validateCoupon(couponCode, userId, planId, amount);
      coupon = result.coupon;
      discountAmount = result.discountAmount;
      amount = amount - discountAmount;
      if (amount < 0) amount = 0;
    }

    // 5. Calculate tax
    const taxRate = parseFloat(process.env.DEFAULT_TAX_RATE || '18.00');
    const taxMode = process.env.TAX_MODE || 'exclusive';
    let taxAmount = 0;
    let totalAmount = amount;

    if (taxMode === 'exclusive') {
      taxAmount = Math.round((amount * taxRate) / 100);
      totalAmount = amount + taxAmount;
    } else {
      // inclusive: tax is already included in amount
      taxAmount = Math.round(amount - (amount * 100) / (100 + taxRate));
      totalAmount = amount;
    }

    // 6. Calculate subscription dates
    const startDate = new Date();
    let endDate = new Date(startDate);
    if (plan.billingCycle === 'monthly') {
      endDate.setMonth(endDate.getMonth() + 1);
    } else if (plan.billingCycle === 'yearly') {
      endDate.setFullYear(endDate.getFullYear() + 1);
    } else {
      // lifetime — set far future date
      endDate.setFullYear(endDate.getFullYear() + 100);
    }

    // 7. Create pending subscription
    const subscriptionId = uuidv4();
    const subscription = await this.Subscription.create({
      id: subscriptionId,
      userId,
      planId,
      organizationId,
      status: SubscriptionStatus.PENDING,
      startDate,
      endDate,
      amount: Number(plan.price),
      currency: plan.currency,
      couponId: coupon ? coupon.id : null,
      taxAmount,
      totalAmount,
      autoRenew: plan.billingCycle !== 'lifetime',
    });

    // 8. Record coupon usage
    if (coupon) {
      await this.couponService.recordUsage(coupon.id, userId, subscriptionId, discountAmount);
    }

    // 9. Create pending invoice
    await this.invoiceService.createInvoice({
      subscriptionId,
      userId,
      planName: plan.name,
      amount: Number(plan.price),
      taxAmount,
      totalAmount,
      currency: plan.currency,
      couponCode: couponCode || null,
      discountAmount,
      taxRate,
      taxMode,
      status: 'pending',
    });

    // 10. If plan is free, activate immediately
    if (totalAmount === 0) {
      await this.activateSubscription(subscriptionId);
      const activeSub = await this.Subscription.findByPk(subscriptionId, {
        include: [{ model: this.Plan, as: 'plan' }],
      });
      return { subscription: activeSub, paymentUrl: null, isFree: true };
    }

    // 11. Call payment service to create payment intent
    let paymentData = null;
    try {
      const response = await axios.post(`${PAYMENT_SERVICE_URL}/api/v1/payments/intents`, {
        userId,
        amount: totalAmount,
        currency: plan.currency,
        provider,
        purpose: 'subscription',
        referenceId: subscriptionId,
        metadata: {
          planName: plan.name,
          planId,
          organizationId,
        },
      });
      paymentData = response.data.data;
    } catch (err) {
      logger.error('Failed to create payment intent', { error: err.message });
      // Rollback subscription
      await subscription.destroy();
      throw new ValidationError('Failed to initiate payment. Please try again.');
    }

    // 12. Update subscription with payment intent id
    subscription.paymentId = paymentData.id;
    await subscription.save();

    logger.info('Subscription purchase initiated', {
      subscriptionId,
      userId,
      planId,
      totalAmount,
    });

    return {
      subscription,
      paymentUrl: paymentData.paymentUrl || paymentData.providerOrderId,
      paymentIntent: paymentData,
      isFree: false,
    };
  }

  /**
   * Activate a pending subscription.
   */
  async activateSubscription(subscriptionId) {
    const subscription = await this.Subscription.findByPk(subscriptionId);
    if (!subscription) {
      throw new NotFoundError('Subscription not found');
    }

    subscription.status = SubscriptionStatus.ACTIVE;
    subscription.startDate = new Date();

    // Recalculate end date from now
    const plan = await this.Plan.findByPk(subscription.planId);
    if (plan) {
      const endDate = new Date();
      if (plan.billingCycle === 'monthly') {
        endDate.setMonth(endDate.getMonth() + 1);
      } else if (plan.billingCycle === 'yearly') {
        endDate.setFullYear(endDate.getFullYear() + 1);
      } else {
        endDate.setFullYear(endDate.getFullYear() + 100);
      }
      subscription.endDate = endDate;
    }

    await subscription.save();

    // Mark invoice as paid
    await this.invoiceService.markPaid(subscriptionId);

    // Cache active subscription
    await this.cacheActiveSubscription(subscription.userId, subscription.organizationId, subscription);

    logger.info('Subscription activated', { subscriptionId, userId: subscription.userId });
    return subscription;
  }

  /**
   * Get current active subscription for a user's organization.
   */
  async getCurrentSubscription(userId, organizationId) {
    // Check cache first
    const cacheKey = `sub:active:${organizationId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const subscription = await this.Subscription.findOne({
      where: {
        userId,
        organizationId,
        status: SubscriptionStatus.ACTIVE,
      },
      include: [{ model: this.Plan, as: 'plan' }],
      order: [['createdAt', 'DESC']],
    });

    if (subscription) {
      await this.redis.setex(cacheKey, 300, JSON.stringify(subscription));
    }

    return subscription;
  }

  /**
   * Get subscription history for a user.
   */
  async getHistory(userId, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const { count, rows } = await this.Subscription.findAndCountAll({
      where: { userId },
      include: [{ model: this.Plan, as: 'plan' }],
      order: [['createdAt', 'DESC']],
      limit,
      offset,
    });

    return { subscriptions: rows, total: count };
  }

  /**
   * Cancel a subscription.
   */
  async cancelSubscription(subscriptionId, userId) {
    const subscription = await this.Subscription.findOne({
      where: { id: subscriptionId, userId },
    });

    if (!subscription) {
      throw new NotFoundError('Subscription not found');
    }

    if (subscription.status === SubscriptionStatus.CANCELLED) {
      throw new ValidationError('Subscription is already cancelled');
    }

    subscription.status = SubscriptionStatus.CANCELLED;
    subscription.autoRenew = false;
    await subscription.save();

    // Invalidate cache
    await this.redis.del(`sub:active:${subscription.organizationId}`);

    logger.info('Subscription cancelled', { subscriptionId, userId });
    return subscription;
  }

  /**
   * Upgrade to a new plan (prorated).
   */
  async upgradeSubscription(subscriptionId, userId, newPlanId, provider = 'razorpay') {
    const currentSub = await this.Subscription.findOne({
      where: { id: subscriptionId, userId, status: SubscriptionStatus.ACTIVE },
      include: [{ model: this.Plan, as: 'plan' }],
    });

    if (!currentSub) {
      throw new NotFoundError('Active subscription not found');
    }

    const newPlan = await this.planService.getPlanById(newPlanId);
    if (!newPlan.isActive) {
      throw new ValidationError('Selected plan is not active');
    }

    if (Number(newPlan.price) <= Number(currentSub.plan.price)) {
      throw new ValidationError('Can only upgrade to a higher-priced plan');
    }

    // Calculate prorated amount
    const now = new Date();
    const totalDays = (new Date(currentSub.endDate) - new Date(currentSub.startDate)) / (1000 * 60 * 60 * 24);
    const remainingDays = Math.max(0, (new Date(currentSub.endDate) - now) / (1000 * 60 * 60 * 24));
    const usedFraction = 1 - (remainingDays / totalDays);
    const currentPlanUsed = Math.round(Number(currentSub.amount) * usedFraction);
    const credit = Number(currentSub.amount) - currentPlanUsed;

    const upgradeCost = Math.max(0, Number(newPlan.price) - credit);

    // Calculate tax on upgrade cost
    const taxRate = parseFloat(process.env.DEFAULT_TAX_RATE || '18.00');
    const taxMode = process.env.TAX_MODE || 'exclusive';
    let taxAmount = 0;
    let totalAmount = upgradeCost;

    if (taxMode === 'exclusive') {
      taxAmount = Math.round((upgradeCost * taxRate) / 100);
      totalAmount = upgradeCost + taxAmount;
    } else {
      taxAmount = Math.round(upgradeCost - (upgradeCost * 100) / (100 + taxRate));
      totalAmount = upgradeCost;
    }

    // Cancel current subscription
    currentSub.status = SubscriptionStatus.CANCELLED;
    await currentSub.save();

    // Create new subscription
    return this.purchase({
      userId,
      planId: newPlanId,
      organizationId: currentSub.organizationId,
      provider,
    });
  }

  /**
   * Check resource limits for a user's active subscription.
   * Returns { allowed, current, max } for the requested resource.
   */
  async checkLimit(userId, organizationId, resource) {
    const subscription = await this.getCurrentSubscription(userId, organizationId);

    if (!subscription || !subscription.plan) {
      return { allowed: false, current: 0, max: 0, message: 'No active subscription' };
    }

    const plan = subscription.plan;
    const limitMap = {
      contacts: plan.maxContacts,
      templates: plan.maxTemplates,
      campaignsPerMonth: plan.maxCampaignsPerMonth,
      messagesPerMonth: plan.maxMessagesPerMonth,
      teamMembers: plan.maxTeamMembers,
      organizations: plan.maxOrganizations,
      whatsappNumbers: plan.maxWhatsappNumbers,
    };

    const max = limitMap[resource];
    if (max === undefined) {
      throw new ValidationError(`Unknown resource: ${resource}`);
    }

    // Current usage would be fetched from respective services via Redis counters
    const usageKey = `usage:${organizationId}:${resource}`;
    const currentStr = await this.redis.get(usageKey);
    const current = currentStr ? parseInt(currentStr, 10) : 0;

    const allowed = current < max;

    if (!allowed) {
      logger.warn('Plan limit reached', { userId, organizationId, resource, current, max });
    }

    return { allowed, current, max };
  }

  /**
   * Get all limits for a user's current subscription.
   */
  async getAllLimits(userId, organizationId) {
    const subscription = await this.getCurrentSubscription(userId, organizationId);

    if (!subscription || !subscription.plan) {
      return null;
    }

    const plan = subscription.plan;
    const resources = [
      'contacts', 'templates', 'campaignsPerMonth',
      'messagesPerMonth', 'teamMembers', 'organizations', 'whatsappNumbers',
    ];

    const limits = {};
    for (const resource of resources) {
      const limitMap = {
        contacts: plan.maxContacts,
        templates: plan.maxTemplates,
        campaignsPerMonth: plan.maxCampaignsPerMonth,
        messagesPerMonth: plan.maxMessagesPerMonth,
        teamMembers: plan.maxTeamMembers,
        organizations: plan.maxOrganizations,
        whatsappNumbers: plan.maxWhatsappNumbers,
      };

      const usageKey = `usage:${organizationId}:${resource}`;
      const currentStr = await this.redis.get(usageKey);
      const current = currentStr ? parseInt(currentStr, 10) : 0;
      const max = limitMap[resource];

      limits[resource] = { current, max, allowed: current < max };
    }

    return { plan: plan.name, limits };
  }

  /**
   * Cache active subscription in Redis.
   */
  async cacheActiveSubscription(userId, organizationId, subscription) {
    const cacheKey = `sub:active:${organizationId}`;
    await this.redis.setex(cacheKey, 300, JSON.stringify(subscription));
  }
}

module.exports = SubscriptionService;
