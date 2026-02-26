'use strict';

const { Router } = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const { createLogger, success } = require('../../../../shared');
const services = require('../config/services');
const { authMiddleware } = require('../middlewares/auth.middleware');
const { apiKeyMiddleware } = require('../middlewares/apiKey.middleware');
const { csrfMiddleware } = require('../middlewares/csrf.middleware');
const { apiLimiter, authLimiter, webhookLimiter } = require('../middlewares/rateLimit.middleware');

const logger = createLogger('api-gateway:routes');

const router = Router();

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Build common proxy options for a downstream service.
 *
 * @param {string} target  Base URL of the downstream service.
 * @param {string} prefix  The route prefix to strip (e.g. '/api/v1/users').
 * @param {object} [opts]  Extra http-proxy-middleware options.
 */
function proxyTo(target, prefix, opts = {}) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    pathRewrite: {
      [`^${prefix}`]: '/api/v1',
    },
    // Forward user context headers to downstream services
    onProxyReq(proxyReq, req) {
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.userId || '');
        proxyReq.setHeader('x-user-email', req.user.email || '');
        proxyReq.setHeader('x-user-is-super-admin', String(req.user.isSuperAdmin || false));
      }

      // Forward organisation context
      const orgId = req.headers['x-organization-id']
        || (req.cookies && req.cookies.nyife_org_id)
        || '';
      proxyReq.setHeader('x-organization-id', orgId);

      // Forward request ID
      if (req.id) {
        proxyReq.setHeader('x-request-id', req.id);
      }

      // If the body was already parsed by express.json(), we need to re-serialise it
      // because http-proxy-middleware will NOT forward a consumed body by default.
      if (req.body && Object.keys(req.body).length > 0 && req.readable === false) {
        const bodyStr = JSON.stringify(req.body);
        proxyReq.setHeader('Content-Type', 'application/json');
        proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyStr));
        proxyReq.write(bodyStr);
      }
    },
    onError(err, req, res) {
      logger.error('Proxy error', {
        target,
        path: req.originalUrl,
        error: err.message,
        requestId: req.id,
      });
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          error: {
            code: 'BAD_GATEWAY',
            message: 'Downstream service unavailable',
          },
          meta: {
            timestamp: new Date().toISOString(),
            requestId: req.id,
          },
        });
      }
    },
    logProvider: () => ({
      log: logger.info.bind(logger),
      debug: logger.debug.bind(logger),
      info: logger.info.bind(logger),
      warn: logger.warn.bind(logger),
      error: logger.error.bind(logger),
    }),
    ...opts,
  });
}

/**
 * Create a proxy that rewrites the path so that
 *  /api/v1/<segment>/... → /api/v1/<segment>/...
 * i.e. forward as-is to the downstream service.
 */
function proxyPassthrough(target) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    onProxyReq(proxyReq, req) {
      if (req.user) {
        proxyReq.setHeader('x-user-id', req.user.userId || '');
        proxyReq.setHeader('x-user-email', req.user.email || '');
        proxyReq.setHeader('x-user-is-super-admin', String(req.user.isSuperAdmin || false));
      }
      const orgId = req.headers['x-organization-id']
        || (req.cookies && req.cookies.nyife_org_id)
        || '';
      proxyReq.setHeader('x-organization-id', orgId);
      if (req.id) proxyReq.setHeader('x-request-id', req.id);

      if (req.body && Object.keys(req.body).length > 0 && req.readable === false) {
        const bodyStr = JSON.stringify(req.body);
        proxyReq.setHeader('Content-Type', 'application/json');
        proxyReq.setHeader('Content-Length', Buffer.byteLength(bodyStr));
        proxyReq.write(bodyStr);
      }
    },
    onError(err, req, res) {
      logger.error('Proxy error', {
        target,
        path: req.originalUrl,
        error: err.message,
        requestId: req.id,
      });
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          error: {
            code: 'BAD_GATEWAY',
            message: 'Downstream service unavailable',
          },
          meta: {
            timestamp: new Date().toISOString(),
            requestId: req.id,
          },
        });
      }
    },
    logProvider: () => ({
      log: logger.info.bind(logger),
      debug: logger.debug.bind(logger),
      info: logger.info.bind(logger),
      warn: logger.warn.bind(logger),
      error: logger.error.bind(logger),
    }),
  });
}

// ─── Health check ───────────────────────────────────────────────────────────

router.get('/health', (_req, res) => {
  return success(res, { status: 'ok', service: 'api-gateway' }, 'API Gateway is healthy');
});

// ─── CSRF token endpoint ────────────────────────────────────────────────────
const crypto = require('crypto');

router.get('/api/v1/auth/csrf', (req, res) => {
  // Generate a random CSRF token, set it as a cookie, and return it in the response
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('csrf', token, {
    httpOnly: false,      // Needs to be readable by JS
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    path: '/',
  });
  return success(res, { token }, 'CSRF token generated');
});

// ═══════════════════════════════════════════════════════════════════════════
//  PUBLIC ROUTES  (no auth middleware)
// ═══════════════════════════════════════════════════════════════════════════

// ── Auth (public) ───────────────────────────────────────────────────────────
router.post(
  '/api/v1/auth/register',
  authLimiter,
  proxyPassthrough(services.auth),
);

router.post(
  '/api/v1/auth/login',
  authLimiter,
  proxyPassthrough(services.auth),
);

router.post(
  '/api/v1/auth/refresh',
  proxyPassthrough(services.auth),
);

router.post(
  '/api/v1/auth/forgot-password',
  authLimiter,
  proxyPassthrough(services.auth),
);

router.post(
  '/api/v1/auth/reset-password',
  authLimiter,
  proxyPassthrough(services.auth),
);

router.post(
  '/api/v1/auth/verify-email',
  proxyPassthrough(services.auth),
);

// OAuth callbacks (GET redirects from Google / Facebook)
router.use(
  '/api/v1/auth/oauth',
  proxyPassthrough(services.auth),
);

// ── Webhooks (public) ───────────────────────────────────────────────────────
router.get(
  '/api/v1/webhooks/meta',
  webhookLimiter,
  proxyTo(services.whatsapp, '/api/v1/webhooks'),
);

router.post(
  '/api/v1/webhooks/meta',
  webhookLimiter,
  proxyTo(services.whatsapp, '/api/v1/webhooks'),
);

// ═══════════════════════════════════════════════════════════════════════════
//  PROTECTED ROUTES  (auth required)
// ═══════════════════════════════════════════════════════════════════════════
//
//  Middleware order: apiKeyMiddleware → authMiddleware → csrfMiddleware → apiLimiter → proxy
//

// ── Auth (protected) ────────────────────────────────────────────────────────
router.use(
  '/api/v1/auth/me',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.auth),
);

router.use(
  '/api/v1/auth/logout',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.auth),
);

// ── Users ───────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/users',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.user),
);

// ── Organizations ───────────────────────────────────────────────────────────
router.use(
  '/api/v1/organizations',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.organization),
);

// ── Subscriptions ───────────────────────────────────────────────────────────
router.use(
  '/api/v1/subscriptions',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.subscription),
);

// ── Wallet ──────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/wallet',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.wallet),
);

// ── Payments ────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/payments',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.payment),
);

// ── Contacts ────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/contacts',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.contact),
);

// ── WhatsApp ────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/whatsapp',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.whatsapp),
);

// ── Templates ───────────────────────────────────────────────────────────────
router.use(
  '/api/v1/templates',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.template),
);

// ── Messages ────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/messages',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.message),
);

// ── Chat ────────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/chat',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.chat),
);

// ── Campaigns ───────────────────────────────────────────────────────────────
router.use(
  '/api/v1/campaigns',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.campaign),
);

// ── Automations ─────────────────────────────────────────────────────────────
router.use(
  '/api/v1/automations',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.automation),
);

// ── Notifications ───────────────────────────────────────────────────────────
router.use(
  '/api/v1/notifications',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.notification),
);

// ── Support ─────────────────────────────────────────────────────────────────
router.use(
  '/api/v1/support',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.support),
);

// ── Analytics ───────────────────────────────────────────────────────────────
router.use(
  '/api/v1/analytics',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  proxyPassthrough(services.analytics),
);

// ── Admin (requires super-admin) ────────────────────────────────────────────
router.use(
  '/api/v1/admin',
  apiKeyMiddleware,
  authMiddleware,
  csrfMiddleware,
  apiLimiter,
  (req, _res, next) => {
    if (!req.user || !req.user.isSuperAdmin) {
      const { ForbiddenError } = require('../../../../shared');
      return next(new ForbiddenError('Super-admin access required'));
    }
    return next();
  },
  proxyPassthrough(services.admin),
);

module.exports = router;
