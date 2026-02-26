'use strict';

const { createLogger } = require('../../../../shared');
const { getRedisClient } = require('../config/redis');
const db = require('../models');
const { todayUTC, daysAgo, getDateRange } = require('../utils/dateUtils');

const logger = createLogger('analytics-service:dashboard');

const { AnalyticsSnapshot, MetricsCounter } = db;
const { Op, fn, col, literal } = db.Sequelize;

const CACHE_TTL = 300; // 5 minutes

/**
 * Get dashboard overview metrics for an organization.
 */
async function getDashboard(organizationId) {
  const redis = getRedisClient();
  const cacheKey = `dashboard:${organizationId}`;

  // Check cache
  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      logger.debug('Dashboard served from cache', { organizationId });
      return JSON.parse(cached);
    }
  } catch (err) {
    logger.warn('Redis cache read failed', { error: err.message });
  }

  const today = todayUTC();
  const sevenDaysAgo = daysAgo(7);

  // ─── Today's metrics from MetricsCounter ──────────────────────────────
  const todayCounters = await MetricsCounter.findAll({
    where: { organizationId, date: today },
    raw: true,
  });

  const todayMetrics = {};
  for (const c of todayCounters) {
    todayMetrics[c.metric_name] = (todayMetrics[c.metric_name] || 0) + Number(c.count);
  }

  // ─── 7-day trends from snapshots ──────────────────────────────────────
  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [sevenDaysAgo, today] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const messages7d = [];
  const contacts7d = [];

  // Also get today's data from counters for the trend
  const dateRange = getDateRange(sevenDaysAgo, today);
  const snapshotMap = {};
  for (const s of snapshots) {
    snapshotMap[s.date] = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
  }

  for (const date of dateRange) {
    const m = snapshotMap[date];
    if (m) {
      messages7d.push({
        date,
        sent: m.messages?.sent || 0,
        received: m.messages?.received || 0,
      });
      contacts7d.push({
        date,
        new: m.contacts?.new || 0,
      });
    } else if (date === today) {
      // Use today's counters
      messages7d.push({
        date,
        sent: todayMetrics['messages.sent'] || 0,
        received: todayMetrics['messages.received'] || 0,
      });
      contacts7d.push({
        date,
        new: todayMetrics['contacts.new'] || 0,
      });
    } else {
      messages7d.push({ date, sent: 0, received: 0 });
      contacts7d.push({ date, new: 0 });
    }
  }

  // ─── Top metrics ──────────────────────────────────────────────────────
  const totalSent7d = messages7d.reduce((sum, d) => sum + d.sent, 0);
  const totalDelivered7d = snapshots.reduce((sum, s) => {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    return sum + (m.messages?.delivered || 0);
  }, 0) + (todayMetrics['messages.delivered'] || 0);
  const totalRead7d = snapshots.reduce((sum, s) => {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    return sum + (m.messages?.read || 0);
  }, 0) + (todayMetrics['messages.read'] || 0);

  const deliveryRate = totalSent7d > 0 ? parseFloat(((totalDelivered7d / totalSent7d) * 100).toFixed(2)) : 0;
  const readRate = totalSent7d > 0 ? parseFloat(((totalRead7d / totalSent7d) * 100).toFixed(2)) : 0;

  // Calculate avg response time from recent snapshots
  const responseTimes = snapshots
    .map((s) => {
      const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
      return m.conversations?.avgResponseTimeSec || 0;
    })
    .filter((t) => t > 0);
  const avgResponseTime = responseTimes.length > 0
    ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
    : 0;

  const dashboard = {
    today: {
      messagesSent: todayMetrics['messages.sent'] || 0,
      messagesReceived: todayMetrics['messages.received'] || 0,
      activeCampaigns: todayMetrics['campaigns.total'] || 0,
      newContacts: todayMetrics['contacts.new'] || 0,
      walletSpent: todayMetrics['wallet.spent'] || 0,
    },
    trends: {
      messages7d,
      contacts7d,
    },
    topMetrics: {
      deliveryRate,
      readRate,
      avgResponseTime,
    },
  };

  // Cache result
  try {
    await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(dashboard));
  } catch (err) {
    logger.warn('Redis cache write failed', { error: err.message });
  }

  logger.info('Dashboard built', { organizationId });
  return dashboard;
}

module.exports = { getDashboard };
