'use strict';

const { createLogger, NotFoundError } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');

const logger = createLogger('subscription-service:plan-service');

const CACHE_PREFIX = 'plans:';
const CACHE_TTL = 300; // 5 minutes

class PlanService {
  constructor(models) {
    this.Plan = models.Plan;
    this.redis = getRedisClient();
  }

  async listActivePlans() {
    const cacheKey = `${CACHE_PREFIX}active`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      logger.debug('Plans fetched from cache');
      return JSON.parse(cached);
    }

    const plans = await this.Plan.findAll({
      where: { isActive: true },
      order: [['sortOrder', 'ASC']],
    });

    await this.redis.setex(cacheKey, CACHE_TTL, JSON.stringify(plans));
    logger.info('Active plans fetched from DB', { count: plans.length });
    return plans;
  }

  async getPlanById(planId) {
    const cacheKey = `${CACHE_PREFIX}${planId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const plan = await this.Plan.findByPk(planId);
    if (!plan) {
      throw new NotFoundError('Plan not found');
    }

    await this.redis.setex(cacheKey, CACHE_TTL, JSON.stringify(plan));
    return plan;
  }

  async invalidateCache() {
    const keys = await this.redis.keys(`${CACHE_PREFIX}*`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
    logger.info('Plan cache invalidated');
  }
}

module.exports = PlanService;
