'use strict';

const cron = require('node-cron');
const { createLogger } = require('../../../../shared');
const {
  buildDailySnapshot,
  buildAgentDailyMetrics,
  getActiveOrganizations,
  getActiveAgents,
} = require('../services/aggregation.service');
const { yesterdayUTC } = require('../utils/dateUtils');

const logger = createLogger('analytics-service:daily-aggregation');

/**
 * Schedule daily aggregation job.
 * Runs every day at 00:05 UTC.
 */
function scheduleDailyAggregation() {
  cron.schedule('5 0 * * *', async () => {
    const date = yesterdayUTC();
    logger.info('Starting daily aggregation', { date });

    try {
      // Get all orgs that have metrics for yesterday
      const orgIds = await getActiveOrganizations(date);
      logger.info(`Found ${orgIds.length} organizations to aggregate`, { date });

      for (const orgId of orgIds) {
        try {
          // Build daily snapshot
          await buildDailySnapshot(orgId, date);

          // Build agent metrics
          const agentIds = await getActiveAgents(orgId, date);
          for (const agentId of agentIds) {
            try {
              await buildAgentDailyMetrics(orgId, agentId, date);
            } catch (agentErr) {
              logger.error('Failed to build agent metrics', {
                organizationId: orgId,
                userId: agentId,
                date,
                error: agentErr.message,
              });
            }
          }
        } catch (orgErr) {
          logger.error('Failed to aggregate for organization', {
            organizationId: orgId,
            date,
            error: orgErr.message,
          });
        }
      }

      logger.info('Daily aggregation complete', { date, organizations: orgIds.length });
    } catch (err) {
      logger.error('Daily aggregation job failed', { date, error: err.message, stack: err.stack });
    }
  }, {
    scheduled: true,
    timezone: 'UTC',
  });

  logger.info('Daily aggregation job scheduled (00:05 UTC)');
}

module.exports = { scheduleDailyAggregation };
