'use strict';

const { createLogger, success } = require('../../../../shared');
const CouponService = require('../services/coupon.service');
const db = require('../models');

const logger = createLogger('subscription-service:coupon-controller');
const couponService = new CouponService(db);

/**
 * POST /coupons/validate — Validate a coupon code
 */
async function validateCoupon(req, res, next) {
  try {
    const { code, planId, amount } = req.body;
    const userId = req.user.id;

    const { coupon, discountAmount } = await couponService.validateCoupon(
      code,
      userId,
      planId,
      amount,
    );

    return success(res, {
      valid: true,
      couponId: coupon.id,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
    }, 'Coupon is valid');
  } catch (err) {
    return next(err);
  }
}

module.exports = { validateCoupon };
