'use strict';

const { Op } = require('sequelize');
const { createLogger, NotFoundError, ValidationError } = require('../../../../shared');
const db = require('../models');
const { getRedisClient } = require('../config/redis');
const { publishEvent } = require('../kafka/producers/index');

const logger = createLogger('automation-service:automation');
const { AutomationRule } = db;

/**
 * Create a new automation rule.
 */
async function createRule(organizationId, data) {
  const rule = await AutomationRule.create({
    ...data,
    organizationId,
  });

  logger.info('Automation rule created', { ruleId: rule.id, type: rule.type, organizationId });
  return rule;
}

/**
 * List automation rules with filters + pagination.
 */
async function listRules(organizationId, { page = 1, limit = 20, search, type, isActive }) {
  const where = { organizationId };

  if (type) where.type = type;
  if (isActive !== null && isActive !== undefined) {
    where.isActive = isActive === 'true' || isActive === true;
  }
  if (search) {
    where.name = { [Op.like]: `%${search}%` };
  }

  const offset = (page - 1) * limit;
  const { count, rows } = await AutomationRule.findAndCountAll({
    where,
    order: [['priority', 'DESC'], ['createdAt', 'DESC']],
    limit: Number(limit),
    offset,
  });

  return { rules: rows, total: count, page: Number(page), limit: Number(limit) };
}

/**
 * Get a single automation rule by ID.
 */
async function getRule(organizationId, ruleId) {
  const rule = await AutomationRule.findOne({
    where: { id: ruleId, organizationId },
  });

  if (!rule) throw new NotFoundError('Automation rule not found');
  return rule;
}

/**
 * Update an automation rule.
 */
async function updateRule(organizationId, ruleId, data) {
  const rule = await getRule(organizationId, ruleId);
  await rule.update(data);

  logger.info('Automation rule updated', { ruleId, organizationId });
  return rule;
}

/**
 * Soft-delete an automation rule.
 */
async function deleteRule(organizationId, ruleId) {
  const rule = await getRule(organizationId, ruleId);
  await rule.destroy();

  logger.info('Automation rule deleted', { ruleId, organizationId });
}

/**
 * Toggle active state of an automation rule.
 */
async function toggleRule(organizationId, ruleId) {
  const rule = await getRule(organizationId, ruleId);
  await rule.update({ isActive: !rule.isActive });

  logger.info('Automation rule toggled', { ruleId, isActive: rule.isActive, organizationId });
  return rule;
}

/**
 * Check if the current time falls within a schedule.
 */
function isWithinSchedule(schedule) {
  if (!schedule) return true;

  const { timezone = 'UTC', days = [0, 1, 2, 3, 4, 5, 6], startTime = '00:00', endTime = '23:59' } = schedule;

  const now = new Date();
  // Get current time in the schedule timezone
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    weekday: 'short',
  });

  const parts = formatter.formatToParts(now);
  const hour = parts.find((p) => p.type === 'hour')?.value || '00';
  const minute = parts.find((p) => p.type === 'minute')?.value || '00';
  const currentTime = `${hour}:${minute}`;

  // Get day of week (0=Sunday)
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = parts.find((p) => p.type === 'weekday')?.value || 'Mon';
  const currentDay = dayMap[weekday] ?? new Date().getDay();

  if (!days.includes(currentDay)) return false;
  if (currentTime < startTime || currentTime > endTime) return false;

  return true;
}

/**
 * Check if a message matches a rule's trigger config.
 */
function matchesTrigger(rule, messageContent) {
  const { triggerConfig, type } = rule;

  // Welcome/away/fallback rules match based on type, not keywords
  if (type === 'welcome_message' || type === 'away_message' || type === 'fallback') {
    return true;
  }

  if (!triggerConfig || !triggerConfig.keywords || triggerConfig.keywords.length === 0) {
    return false;
  }

  const { keywords, matchType = 'contains', caseSensitive = false } = triggerConfig;
  const content = caseSensitive ? messageContent : messageContent.toLowerCase();

  return keywords.some((keyword) => {
    const kw = caseSensitive ? keyword : keyword.toLowerCase();

    switch (matchType) {
      case 'exact':
        return content === kw;
      case 'contains':
        return content.includes(kw);
      case 'regex':
        try {
          const regex = new RegExp(kw, caseSensitive ? '' : 'i');
          return regex.test(messageContent);
        } catch {
          return false;
        }
      default:
        return content.includes(kw);
    }
  });
}

/**
 * Process an incoming message against automation rules.
 * Returns the response config of the first matching rule, or null.
 */
async function processIncomingMessage(organizationId, whatsappAccountId, contactPhone, contactName, messageContent, messageType) {
  // Fetch all active keyword_reply rules for this org/account, sorted by priority desc
  const rules = await AutomationRule.findAll({
    where: {
      organizationId,
      whatsappAccountId,
      isActive: true,
      type: 'keyword_reply',
    },
    order: [['priority', 'DESC'], ['createdAt', 'ASC']],
  });

  for (const rule of rules) {
    // Check schedule
    if (!isWithinSchedule(rule.schedule)) continue;

    // Check trigger match
    if (!matchesTrigger(rule, messageContent)) continue;

    // Match found — increment hit count
    await AutomationRule.update(
      {
        hitCount: db.sequelize.literal('hit_count + 1'),
        lastTriggeredAt: new Date(),
      },
      { where: { id: rule.id } },
    );

    logger.info('Automation rule matched', {
      ruleId: rule.id,
      ruleName: rule.name,
      contactPhone,
      messageContent: messageContent.substring(0, 100),
    });

    return {
      ruleId: rule.id,
      ruleName: rule.name,
      responseConfig: rule.responseConfig,
    };
  }

  // Check fallback rules if no keyword matched
  const fallbackRule = await AutomationRule.findOne({
    where: {
      organizationId,
      whatsappAccountId,
      isActive: true,
      type: 'fallback',
    },
    order: [['priority', 'DESC']],
  });

  if (fallbackRule && isWithinSchedule(fallbackRule.schedule)) {
    await AutomationRule.update(
      {
        hitCount: db.sequelize.literal('hit_count + 1'),
        lastTriggeredAt: new Date(),
      },
      { where: { id: fallbackRule.id } },
    );

    logger.info('Fallback rule matched', {
      ruleId: fallbackRule.id,
      contactPhone,
    });

    return {
      ruleId: fallbackRule.id,
      ruleName: fallbackRule.name,
      responseConfig: fallbackRule.responseConfig,
    };
  }

  return null;
}

/**
 * Test an automation rule against a sample message.
 */
async function testRule(organizationId, ruleId, { messageContent, messageType, contactPhone, contactName }) {
  const rule = await getRule(organizationId, ruleId);

  const matches = matchesTrigger(rule, messageContent);
  const withinSchedule = isWithinSchedule(rule.schedule);

  return {
    matches,
    withinSchedule,
    wouldFire: matches && withinSchedule,
    rule: {
      id: rule.id,
      name: rule.name,
      type: rule.type,
      triggerConfig: rule.triggerConfig,
      responseConfig: rule.responseConfig,
    },
    testInput: { messageContent, messageType, contactPhone, contactName },
  };
}

module.exports = {
  createRule,
  listRules,
  getRule,
  updateRule,
  deleteRule,
  toggleRule,
  processIncomingMessage,
  testRule,
  matchesTrigger,
  isWithinSchedule,
};
