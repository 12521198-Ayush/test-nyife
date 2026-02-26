'use strict';

const { Op } = require('sequelize');
const { createLogger, NotFoundError, ValidationError } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('subscription-service:coupon-service');

class CouponService {
  constructor(models) {
    this.Coupon = models.Coupon;
    this.CouponUsage = models.CouponUsage;
    this.redis = getRedisClient();
  }

  /**
   * Validate a coupon code for a given user and plan.
   * Returns the coupon and calculated discount amount.
   */
  async validateCoupon(code, userId, planId, amount) {
    const coupon = await this.Coupon.findOne({
      where: {
        code: code.toUpperCase(),
        isActive: true,
      },
    });

    if (!coupon) {
      throw new NotFoundError('Coupon not found or inactive');
    }

    const today = new Date().toISOString().split('T')[0];

    // Check date validity
    if (today < coupon.validFrom || today > coupon.validUntil) {
      throw new ValidationError('Coupon has expired or is not yet valid');
    }

    // Check minimum purchase
    if (amount < coupon.minPurchase) {
      throw new ValidationError(`Minimum purchase amount is ₹${(coupon.minPurchase / 100).toFixed(2)}`);
    }

    // Check plan applicability
    if (coupon.applicablePlanIds && coupon.applicablePlanIds.length > 0) {
      if (!coupon.applicablePlanIds.includes(planId)) {
        throw new ValidationError('Coupon is not applicable to this plan');
      }
    }

    // Check global usage limit
    if (coupon.maxUses !== null) {
      const totalUsages = await this.CouponUsage.count({
        where: { couponId: coupon.id },
      });
      if (totalUsages >= coupon.maxUses) {
        throw new ValidationError('Coupon usage limit has been reached');
      }
    }

    // Check per-user usage limit
    const userUsages = await this.CouponUsage.count({
      where: { couponId: coupon.id, userId },
    });
    if (userUsages >= coupon.maxUsesPerUser) {
      throw new ValidationError('You have already used this coupon the maximum number of times');
    }

    // Calculate discount
    const discountAmount = this.calculateDiscount(coupon, amount);

    logger.info('Coupon validated', { code, userId, discountAmount });

    return { coupon, discountAmount };
  }

  /**
   * Record coupon usage after a subscription is created.
   */
  async recordUsage(couponId, userId, subscriptionId, discountAmount) {
    return this.CouponUsage.create({
      couponId,
      userId,
      subscriptionId,
      discountAmount,
    });
  }

  /**
   * Calculate the discount amount for a given coupon and base amount.
   */
  calculateDiscount(coupon, amount) {
    if (coupon.discountType === 'percentage') {
      return Math.floor((amount * coupon.discountValue) / 100);
    }
    // Flat discount — value is already in paise/cents
    return Math.min(coupon.discountValue, amount);
  }
}

module.exports = CouponService;
