'use strict';

const axios = require('axios');
const { createLogger, AppError } = require('../../../../shared');

const logger = createLogger('admin-service:analytics');

const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://localhost:3001';
const ORG_SERVICE_URL = process.env.ORG_SERVICE_URL || 'http://localhost:3003';
const SUBSCRIPTION_SERVICE_URL = process.env.SUBSCRIPTION_SERVICE_URL || 'http://localhost:3004';
const WALLET_SERVICE_URL = process.env.WALLET_SERVICE_URL || 'http://localhost:3005';
const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3006';
const ANALYTICS_SERVICE_URL = process.env.ANALYTICS_SERVICE_URL || 'http://localhost:3016';

function internalHeaders() {
  return {
    'X-Internal-Service': 'admin-service',
    'Content-Type': 'application/json',
  };
}

async function safeGet(url) {
  try {
    const res = await axios.get(url, { headers: internalHeaders(), timeout: 15000 });
    return res.data;
  } catch (err) {
    logger.warn('Analytics service call failed', { url, error: err.message });
    return null;
  }
}

/**
 * Platform-wide overview: total users, orgs, messages, revenue, active subscriptions.
 */
async function getOverview() {
  const [usersData, orgsData, subsData, analyticsData] = await Promise.all([
    safeGet(`${AUTH_SERVICE_URL}/api/v1/auth/internal/stats`),
    safeGet(`${ORG_SERVICE_URL}/api/v1/organizations/internal/stats`),
    safeGet(`${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/stats`),
    safeGet(`${ANALYTICS_SERVICE_URL}/api/v1/analytics/internal/platform-overview`),
  ]);

  return {
    totalUsers: usersData?.data?.totalUsers || usersData?.totalUsers || 0,
    totalOrganizations: orgsData?.data?.totalOrganizations || orgsData?.totalOrganizations || 0,
    activeSubscriptions: subsData?.data?.activeSubscriptions || subsData?.activeSubscriptions || 0,
    totalRevenue: subsData?.data?.totalRevenue || subsData?.totalRevenue || 0,
    totalMessages: analyticsData?.data?.totalMessages || analyticsData?.totalMessages || 0,
    monthlyActiveUsers: analyticsData?.data?.monthlyActiveUsers || 0,
  };
}

/**
 * Revenue analytics: total payments, MRR, ARR, churn rate.
 */
async function getRevenue(dateFrom, dateTo) {
  const params = new URLSearchParams();
  if (dateFrom) params.append('dateFrom', dateFrom);
  if (dateTo) params.append('dateTo', dateTo);

  const [paymentData, subData] = await Promise.all([
    safeGet(`${PAYMENT_SERVICE_URL}/api/v1/payments/internal/stats?${params}`),
    safeGet(`${SUBSCRIPTION_SERVICE_URL}/api/v1/subscriptions/internal/revenue-stats?${params}`),
  ]);

  return {
    totalPayments: paymentData?.data?.totalPayments || 0,
    totalAmount: paymentData?.data?.totalAmount || 0,
    mrr: subData?.data?.mrr || 0,
    arr: subData?.data?.arr || 0,
    churnRate: subData?.data?.churnRate || 0,
    refunds: paymentData?.data?.refunds || 0,
  };
}

/**
 * User growth analytics.
 */
async function getUserGrowth(dateFrom, dateTo) {
  const params = new URLSearchParams();
  if (dateFrom) params.append('dateFrom', dateFrom);
  if (dateTo) params.append('dateTo', dateTo);

  const data = await safeGet(`${AUTH_SERVICE_URL}/api/v1/auth/internal/user-growth?${params}`);

  return {
    newRegistrations: data?.data?.newRegistrations || data?.newRegistrations || [],
    totalUsers: data?.data?.totalUsers || data?.totalUsers || 0,
    activeUsers: data?.data?.activeUsers || data?.activeUsers || 0,
    suspendedUsers: data?.data?.suspendedUsers || data?.suspendedUsers || 0,
  };
}

/**
 * Message analytics.
 */
async function getMessages(dateFrom, dateTo) {
  const params = new URLSearchParams();
  if (dateFrom) params.append('dateFrom', dateFrom);
  if (dateTo) params.append('dateTo', dateTo);

  const data = await safeGet(`${ANALYTICS_SERVICE_URL}/api/v1/analytics/internal/messages?${params}`);

  return {
    totalMessages: data?.data?.totalMessages || 0,
    sent: data?.data?.sent || 0,
    delivered: data?.data?.delivered || 0,
    read: data?.data?.read || 0,
    failed: data?.data?.failed || 0,
    messagesByDay: data?.data?.messagesByDay || [],
  };
}

module.exports = {
  getOverview,
  getRevenue,
  getUserGrowth,
  getMessages,
};
