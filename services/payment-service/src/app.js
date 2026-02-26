'use strict';

require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { v4: uuidv4 } = require('uuid');
const { createLogger, NotFoundError } = require('../../../shared');
const { errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');

const logger = createLogger('payment-service');

// ─── Express app ───────────────────────────────────────────────────────────
const app = express();

// Security headers
app.set('trust proxy', 1);
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-User-ID', 'X-User-Email', 'X-Organization-ID'],
}));

// Compression
app.use(compression());

// Morgan → Winston stream
const morganStream = {
  write: (message) => logger.http(message.trim()),
};
app.use(morgan('combined', { stream: morganStream }));

// Cookie parser
app.use(cookieParser());

// ─── IMPORTANT: Webhook routes MUST use express.raw() BEFORE express.json() ─
// Webhook routes need the raw body buffer for signature verification
app.use(
  '/api/v1/payments/webhooks',
  express.raw({ type: 'application/json' }),
);

// All other routes use express.json()
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request ID middleware
app.use((req, _res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  next();
});

// ─── Health check ──────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'payment-service',
    timestamp: new Date().toISOString(),
  });
});

// ─── Routes ────────────────────────────────────────────────────────────────
app.use('/api/v1/payments', routes);

// 404 handler
app.use((req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Global error handler
app.use(errorHandler);

module.exports = app;
