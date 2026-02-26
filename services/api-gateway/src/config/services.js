'use strict';

/**
 * Service URLs — resolve using Docker service names when SERVICE_HOST_<NAME>
 * is set, otherwise fall back to localhost for local dev.
 *
 * In docker-compose, env vars like AUTH_SERVICE_HOST=auth-service are set.
 */
function svcUrl(envHost, envPort, defaultPort) {
  const host = process.env[envHost] || 'localhost';
  const port = process.env[envPort] || defaultPort;
  return `http://${host}:${port}`;
}

module.exports = {
  auth:         svcUrl('AUTH_SERVICE_HOST',         'AUTH_SERVICE_PORT',         3001),
  user:         svcUrl('USER_SERVICE_HOST',         'USER_SERVICE_PORT',         3002),
  organization: svcUrl('ORGANIZATION_SERVICE_HOST', 'ORGANIZATION_SERVICE_PORT', 3003),
  subscription: svcUrl('SUBSCRIPTION_SERVICE_HOST', 'SUBSCRIPTION_SERVICE_PORT', 3004),
  wallet:       svcUrl('WALLET_SERVICE_HOST',       'WALLET_SERVICE_PORT',       3005),
  payment:      svcUrl('PAYMENT_SERVICE_HOST',      'PAYMENT_SERVICE_PORT',      3006),
  contact:      svcUrl('CONTACT_SERVICE_HOST',      'CONTACT_SERVICE_PORT',      3007),
  whatsapp:     svcUrl('WHATSAPP_SERVICE_HOST',     'WHATSAPP_SERVICE_PORT',     3008),
  template:     svcUrl('TEMPLATE_SERVICE_HOST',     'TEMPLATE_SERVICE_PORT',     3009),
  message:      svcUrl('MESSAGE_SERVICE_HOST',      'MESSAGE_SERVICE_PORT',      3010),
  chat:         svcUrl('CHAT_SERVICE_HOST',         'CHAT_SERVICE_PORT',         3011),
  campaign:     svcUrl('CAMPAIGN_SERVICE_HOST',     'CAMPAIGN_SERVICE_PORT',     3012),
  automation:   svcUrl('AUTOMATION_SERVICE_HOST',   'AUTOMATION_SERVICE_PORT',   3013),
  notification: svcUrl('NOTIFICATION_SERVICE_HOST', 'NOTIFICATION_SERVICE_PORT', 3014),
  support:      svcUrl('SUPPORT_SERVICE_HOST',      'SUPPORT_SERVICE_PORT',      3015),
  analytics:    svcUrl('ANALYTICS_SERVICE_HOST',    'ANALYTICS_SERVICE_PORT',    3016),
  admin:        svcUrl('ADMIN_SERVICE_HOST',        'ADMIN_SERVICE_PORT',        3017),
};
