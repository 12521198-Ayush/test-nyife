'use strict';

const { Op, literal } = require('sequelize');
const { v4: uuidv4 } = require('uuid');
const { createLogger } = require('../../../../shared');
const db = require('../models');
const { todayUTC, currentHourUTC } = require('../utils/dateUtils');

const logger = createLogger('analytics-service:aggregation');

const { MetricsCounter, AnalyticsSnapshot, AgentMetrics } = db;

/**
 * Increment a metric counter — upsert (ON DUPLICATE KEY UPDATE count = count + amount).
 */
async function incrementCounter(organizationId, metricName, date, hour, amount = 1) {
  const dateStr = date || todayUTC();
  const hourVal = hour !== undefined && hour !== null ? hour : currentHourUTC();

  try {
    // Try to find existing record
    const existing = await MetricsCounter.findOne({
      where: {
        organizationId,
        metricName,
        date: dateStr,
        hour: hourVal,
      },
    });

    if (existing) {
      await existing.update({
        count: literal(`count + ${Number(amount)}`),
      });
      logger.debug('Counter incremented', { organizationId, metricName, dateStr, hourVal, amount });
    } else {
      await MetricsCounter.create({
        id: uuidv4(),
        organizationId,
        metricName,
        date: dateStr,
        hour: hourVal,
        count: amount,
      });
      logger.debug('Counter created', { organizationId, metricName, dateStr, hourVal, amount });
    }
  } catch (err) {
    // Handle race condition — retry with increment
    if (err.name === 'SequelizeUniqueConstraintError') {
      await MetricsCounter.update(
        { count: literal(`count + ${Number(amount)}`) },
        {
          where: {
            organizationId,
            metricName,
            date: dateStr,
            hour: hourVal,
          },
        },
      );
      logger.debug('Counter incremented (retry)', { organizationId, metricName, dateStr, hourVal, amount });
    } else {
      logger.error('Failed to increment counter', { organizationId, metricName, error: err.message });
      throw err;
    }
  }
}

/**
 * Build daily snapshot for an organization by aggregating MetricsCounters.
 */
async function buildDailySnapshot(organizationId, date) {
  try {
    // Get all counters for this org + date
    const counters = await MetricsCounter.findAll({
      where: { organizationId, date },
      raw: true,
    });

    // Aggregate by metricName
    const totals = {};
    for (const c of counters) {
      if (!totals[c.metric_name]) {
        totals[c.metric_name] = 0;
      }
      totals[c.metric_name] += Number(c.count);
    }

    const metrics = {
      messages: {
        sent: totals['messages.sent'] || 0,
        received: totals['messages.received'] || 0,
        delivered: totals['messages.delivered'] || 0,
        read: totals['messages.read'] || 0,
        failed: totals['messages.failed'] || 0,
        total: (totals['messages.sent'] || 0) + (totals['messages.received'] || 0),
      },
      campaigns: {
        total: totals['campaigns.total'] || 0,
        completed: totals['campaigns.completed'] || 0,
        deliveryRate: 0,
        readRate: 0,
      },
      contacts: {
        total: totals['contacts.total'] || 0,
        new: totals['contacts.new'] || 0,
        active: totals['contacts.active'] || 0,
      },
      conversations: {
        total: totals['conversations.total'] || 0,
        resolved: totals['conversations.resolved'] || 0,
        avgResponseTimeSec: totals['conversations.avg_response_time'] || 0,
      },
      wallet: {
        balance: 0,
        spent: totals['wallet.spent'] || 0,
        recharged: totals['wallet.recharged'] || 0,
      },
      automations: {
        triggered: totals['automations.triggered'] || 0,
        workflows_run: totals['automations.workflows_run'] || 0,
      },
    };

    // Calculate rates
    if (metrics.messages.sent > 0) {
      metrics.campaigns.deliveryRate = parseFloat(
        ((metrics.messages.delivered / metrics.messages.sent) * 100).toFixed(2),
      );
      metrics.campaigns.readRate = parseFloat(
        ((metrics.messages.read / metrics.messages.sent) * 100).toFixed(2),
      );
    }

    // Upsert snapshot
    const existing = await AnalyticsSnapshot.findOne({
      where: { organizationId, date },
    });

    if (existing) {
      await existing.update({ metrics });
      logger.info('Daily snapshot updated', { organizationId, date });
    } else {
      await AnalyticsSnapshot.create({
        id: uuidv4(),
        organizationId,
        date,
        metrics,
      });
      logger.info('Daily snapshot created', { organizationId, date });
    }

    return metrics;
  } catch (err) {
    logger.error('Failed to build daily snapshot', { organizationId, date, error: err.message });
    throw err;
  }
}

/**
 * Build agent daily metrics.
 */
async function buildAgentDailyMetrics(organizationId, userId, date) {
  try {
    // Gather agent-specific counters
    const counters = await MetricsCounter.findAll({
      where: {
        organizationId,
        date,
        metricName: {
          [Op.like]: `agent.${userId}.%`,
        },
      },
      raw: true,
    });

    const totals = {};
    for (const c of counters) {
      const shortName = c.metric_name.replace(`agent.${userId}.`, '');
      totals[shortName] = (totals[shortName] || 0) + Number(c.count);
    }

    const data = {
      conversationsHandled: totals['conversations'] || 0,
      messagesHandled: totals['messages'] || 0,
      avgResponseTimeSec: totals['avg_response_time'] || null,
      firstResponseTimeSec: totals['first_response_time'] || null,
      resolvedCount: totals['resolved'] || 0,
      rating: null,
    };

    // Upsert agent metrics
    const existing = await AgentMetrics.findOne({
      where: { organizationId, userId, date },
    });

    if (existing) {
      await existing.update(data);
    } else {
      await AgentMetrics.create({
        id: uuidv4(),
        organizationId,
        userId,
        date,
        ...data,
      });
    }

    logger.info('Agent daily metrics built', { organizationId, userId, date });
    return data;
  } catch (err) {
    logger.error('Failed to build agent daily metrics', { organizationId, userId, date, error: err.message });
    throw err;
  }
}

/**
 * Get all distinct organization IDs that have counters for a given date.
 */
async function getActiveOrganizations(date) {
  const results = await MetricsCounter.findAll({
    attributes: [[db.Sequelize.fn('DISTINCT', db.Sequelize.col('organization_id')), 'organizationId']],
    where: { date },
    raw: true,
  });
  return results.map((r) => r.organizationId);
}

/**
 * Get all distinct agent user IDs for an org on a given date.
 */
async function getActiveAgents(organizationId, date) {
  const results = await MetricsCounter.findAll({
    attributes: [[db.Sequelize.fn('DISTINCT', db.Sequelize.col('organization_id')), 'organizationId']],
    where: {
      organizationId,
      date,
      metricName: { [Op.like]: 'agent.%' },
    },
    raw: true,
  });

  // Extract user IDs from metric names like agent.<userId>.conversations
  const agentCounters = await MetricsCounter.findAll({
    attributes: ['metricName'],
    where: {
      organizationId,
      date,
      metricName: { [Op.like]: 'agent.%' },
    },
    group: ['metricName'],
    raw: true,
  });

  const userIds = new Set();
  for (const c of agentCounters) {
    const parts = c.metricName.split('.');
    if (parts.length >= 2) {
      userIds.add(parts[1]);
    }
  }

  return Array.from(userIds);
}

module.exports = {
  incrementCounter,
  buildDailySnapshot,
  buildAgentDailyMetrics,
  getActiveOrganizations,
  getActiveAgents,
};
