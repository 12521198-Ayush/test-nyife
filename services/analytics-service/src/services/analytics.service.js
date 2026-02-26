'use strict';

const { Op, fn, col, literal } = require('sequelize');
const { Parser } = require('json2csv');
const { createLogger, NotFoundError } = require('../../../../shared');
const db = require('../models');
const { getDateRange, formatDate } = require('../utils/dateUtils');

const logger = createLogger('analytics-service:analytics');

const { AnalyticsSnapshot, MetricsCounter, AgentMetrics } = db;

// ─── Message Analytics ──────────────────────────────────────────────────────
async function getMessageAnalytics(organizationId, dateFrom, dateTo, groupBy = 'day') {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);

  if (groupBy === 'hour') {
    // Hourly breakdown from MetricsCounter
    const counters = await MetricsCounter.findAll({
      where: {
        organizationId,
        date: { [Op.between]: [fromStr, toStr] },
        metricName: { [Op.like]: 'messages.%' },
      },
      order: [['date', 'ASC'], ['hour', 'ASC']],
      raw: true,
    });

    // Group by date+hour
    const grouped = {};
    for (const c of counters) {
      const key = `${c.date}_${c.hour}`;
      if (!grouped[key]) {
        grouped[key] = { date: c.date, hour: c.hour, sent: 0, received: 0, delivered: 0, read: 0, failed: 0 };
      }
      const metricShort = c.metric_name.replace('messages.', '');
      if (grouped[key][metricShort] !== undefined) {
        grouped[key][metricShort] += Number(c.count);
      }
    }

    return Object.values(grouped);
  }

  // Day/week/month grouping from snapshots + counters
  const dateRange = getDateRange(fromStr, toStr);

  // Get snapshots
  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [fromStr, toStr] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const snapshotMap = {};
  for (const s of snapshots) {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    snapshotMap[s.date] = m.messages || { sent: 0, received: 0, delivered: 0, read: 0, failed: 0 };
  }

  // Fill missing dates from counters
  const dailyData = [];
  for (const date of dateRange) {
    if (snapshotMap[date]) {
      dailyData.push({ date, ...snapshotMap[date] });
    } else {
      // Aggregate from counters
      const counters = await MetricsCounter.findAll({
        where: {
          organizationId,
          date,
          metricName: { [Op.like]: 'messages.%' },
        },
        raw: true,
      });

      const dayMetrics = { date, sent: 0, received: 0, delivered: 0, read: 0, failed: 0 };
      for (const c of counters) {
        const metricShort = c.metric_name.replace('messages.', '');
        if (dayMetrics[metricShort] !== undefined) {
          dayMetrics[metricShort] += Number(c.count);
        }
      }
      dailyData.push(dayMetrics);
    }
  }

  if (groupBy === 'day') return dailyData;

  // Group by week or month
  return groupData(dailyData, groupBy);
}

// ─── Campaign Analytics ─────────────────────────────────────────────────────
async function getCampaignAnalytics(organizationId, dateFrom, dateTo) {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);

  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [fromStr, toStr] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const data = snapshots.map((s) => {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    return {
      date: s.date,
      total: m.campaigns?.total || 0,
      completed: m.campaigns?.completed || 0,
      deliveryRate: m.campaigns?.deliveryRate || 0,
      readRate: m.campaigns?.readRate || 0,
    };
  });

  // Summary
  const summary = {
    totalCampaigns: data.reduce((sum, d) => sum + d.total, 0),
    completedCampaigns: data.reduce((sum, d) => sum + d.completed, 0),
    avgDeliveryRate: data.length > 0
      ? parseFloat((data.reduce((sum, d) => sum + d.deliveryRate, 0) / data.length).toFixed(2))
      : 0,
    avgReadRate: data.length > 0
      ? parseFloat((data.reduce((sum, d) => sum + d.readRate, 0) / data.length).toFixed(2))
      : 0,
  };

  return { daily: data, summary };
}

// ─── Contact Analytics ──────────────────────────────────────────────────────
async function getContactAnalytics(organizationId, dateFrom, dateTo, groupBy = 'day') {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);
  const dateRange = getDateRange(fromStr, toStr);

  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [fromStr, toStr] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const snapshotMap = {};
  for (const s of snapshots) {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    snapshotMap[s.date] = m.contacts || { total: 0, new: 0, active: 0 };
  }

  const dailyData = [];
  let cumulativeNew = 0;

  for (const date of dateRange) {
    const c = snapshotMap[date] || { total: 0, new: 0, active: 0 };
    cumulativeNew += c.new;
    dailyData.push({
      date,
      new: c.new,
      cumulative: cumulativeNew,
      active: c.active,
    });
  }

  if (groupBy === 'day') return dailyData;
  return groupData(dailyData, groupBy);
}

// ─── Conversation Analytics ─────────────────────────────────────────────────
async function getConversationAnalytics(organizationId, dateFrom, dateTo) {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);

  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [fromStr, toStr] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const data = snapshots.map((s) => {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    return {
      date: s.date,
      total: m.conversations?.total || 0,
      resolved: m.conversations?.resolved || 0,
      avgResponseTimeSec: m.conversations?.avgResponseTimeSec || 0,
    };
  });

  const totalConversations = data.reduce((sum, d) => sum + d.total, 0);
  const totalResolved = data.reduce((sum, d) => sum + d.resolved, 0);
  const responseTimes = data.filter((d) => d.avgResponseTimeSec > 0).map((d) => d.avgResponseTimeSec);

  const summary = {
    totalConversations,
    totalResolved,
    resolutionRate: totalConversations > 0
      ? parseFloat(((totalResolved / totalConversations) * 100).toFixed(2))
      : 0,
    avgResponseTimeSec: responseTimes.length > 0
      ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
      : 0,
  };

  return { daily: data, summary };
}

// ─── Agent Analytics ────────────────────────────────────────────────────────
async function getAgentAnalytics(organizationId, dateFrom, dateTo, userId = null) {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);

  const where = {
    organizationId,
    date: { [Op.between]: [fromStr, toStr] },
  };
  if (userId) where.userId = userId;

  const metrics = await AgentMetrics.findAll({
    where,
    order: [['date', 'ASC'], ['userId', 'ASC']],
    raw: true,
  });

  // Group by agent
  const agentMap = {};
  for (const m of metrics) {
    if (!agentMap[m.user_id]) {
      agentMap[m.user_id] = {
        userId: m.user_id,
        totalConversations: 0,
        totalMessages: 0,
        totalResolved: 0,
        avgResponseTimes: [],
        firstResponseTimes: [],
        ratings: [],
        daily: [],
      };
    }
    const agent = agentMap[m.user_id];
    agent.totalConversations += m.conversations_handled;
    agent.totalMessages += m.messages_handled;
    agent.totalResolved += m.resolved_count;
    if (m.avg_response_time_sec) agent.avgResponseTimes.push(m.avg_response_time_sec);
    if (m.first_response_time_sec) agent.firstResponseTimes.push(m.first_response_time_sec);
    if (m.rating) agent.ratings.push(Number(m.rating));
    agent.daily.push({
      date: m.date,
      conversationsHandled: m.conversations_handled,
      messagesHandled: m.messages_handled,
      resolvedCount: m.resolved_count,
      avgResponseTimeSec: m.avg_response_time_sec,
    });
  }

  // Calculate aggregates
  const agents = Object.values(agentMap).map((agent) => ({
    userId: agent.userId,
    totalConversations: agent.totalConversations,
    totalMessages: agent.totalMessages,
    totalResolved: agent.totalResolved,
    avgResponseTimeSec: agent.avgResponseTimes.length > 0
      ? Math.round(agent.avgResponseTimes.reduce((a, b) => a + b, 0) / agent.avgResponseTimes.length)
      : null,
    firstResponseTimeSec: agent.firstResponseTimes.length > 0
      ? Math.round(agent.firstResponseTimes.reduce((a, b) => a + b, 0) / agent.firstResponseTimes.length)
      : null,
    avgRating: agent.ratings.length > 0
      ? parseFloat((agent.ratings.reduce((a, b) => a + b, 0) / agent.ratings.length).toFixed(2))
      : null,
    daily: agent.daily,
  }));

  return agents;
}

// ─── Wallet Analytics ───────────────────────────────────────────────────────
async function getWalletAnalytics(organizationId, dateFrom, dateTo, groupBy = 'day') {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);
  const dateRange = getDateRange(fromStr, toStr);

  const snapshots = await AnalyticsSnapshot.findAll({
    where: {
      organizationId,
      date: { [Op.between]: [fromStr, toStr] },
    },
    order: [['date', 'ASC']],
    raw: true,
  });

  const snapshotMap = {};
  for (const s of snapshots) {
    const m = typeof s.metrics === 'string' ? JSON.parse(s.metrics) : s.metrics;
    snapshotMap[s.date] = m.wallet || { spent: 0, recharged: 0 };
  }

  const dailyData = dateRange.map((date) => {
    const w = snapshotMap[date] || { spent: 0, recharged: 0 };
    return {
      date,
      spent: w.spent,
      recharged: w.recharged,
      net: w.recharged - w.spent,
    };
  });

  const summary = {
    totalSpent: dailyData.reduce((sum, d) => sum + d.spent, 0),
    totalRecharged: dailyData.reduce((sum, d) => sum + d.recharged, 0),
    netChange: dailyData.reduce((sum, d) => sum + d.net, 0),
  };

  if (groupBy === 'day') return { daily: dailyData, summary };
  return { daily: groupData(dailyData, groupBy), summary };
}

// ─── CSV Export ─────────────────────────────────────────────────────────────
async function exportToCSV(organizationId, type, dateFrom, dateTo) {
  const fromStr = formatDate(dateFrom);
  const toStr = formatDate(dateTo);

  let data;
  let fields;

  switch (type) {
    case 'messages': {
      const result = await getMessageAnalytics(organizationId, fromStr, toStr, 'day');
      data = result;
      fields = ['date', 'sent', 'received', 'delivered', 'read', 'failed'];
      break;
    }
    case 'campaigns': {
      const result = await getCampaignAnalytics(organizationId, fromStr, toStr);
      data = result.daily;
      fields = ['date', 'total', 'completed', 'deliveryRate', 'readRate'];
      break;
    }
    case 'contacts': {
      const result = await getContactAnalytics(organizationId, fromStr, toStr, 'day');
      data = result;
      fields = ['date', 'new', 'cumulative', 'active'];
      break;
    }
    default:
      throw new NotFoundError(`Export type '${type}' not supported`);
  }

  const parser = new Parser({ fields });
  const csv = parser.parse(data);

  logger.info('CSV export generated', { organizationId, type, rows: data.length });
  return csv;
}

// ─── Helper: Group data by week/month ───────────────────────────────────────
function groupData(dailyData, groupBy) {
  const groups = {};

  for (const d of dailyData) {
    let key;
    const dateObj = new Date(d.date);

    if (groupBy === 'week') {
      // Get Monday of the week
      const dayOfWeek = dateObj.getUTCDay();
      const diff = dateObj.getUTCDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
      const monday = new Date(dateObj);
      monday.setUTCDate(diff);
      key = formatDate(monday);
    } else if (groupBy === 'month') {
      key = d.date.slice(0, 7); // YYYY-MM
    } else {
      key = d.date;
    }

    if (!groups[key]) {
      groups[key] = { period: key };
    }

    // Sum up numeric fields
    for (const [field, value] of Object.entries(d)) {
      if (field === 'date' || field === 'period') continue;
      if (typeof value === 'number') {
        groups[key][field] = (groups[key][field] || 0) + value;
      }
    }
  }

  return Object.values(groups);
}

module.exports = {
  getMessageAnalytics,
  getCampaignAnalytics,
  getContactAnalytics,
  getConversationAnalytics,
  getAgentAnalytics,
  getWalletAnalytics,
  exportToCSV,
};
