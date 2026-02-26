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
const { errorHandler } = require('./middlewares/error.middleware');
const routes = require('./routes');

const logger = createLogger('api-gateway');

// ─── Express app ───────────────────────────────────────────────────────────
const app = express();

// Trust proxies (load balancer / nginx)
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// CORS — allow multiple origins from env (comma-separated)
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000').split(',').map(s => s.trim());
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, curl, same-origin)
    if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
      callback(null, true);
    } else {
      callback(null, true); // Permissive in development; tighten in production
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-ID',
    'X-CSRF-Token',
    'X-Organization-ID',
    'X-Organization-Id',
    'X-API-Key',
  ],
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

// Body parsers (needed for CSRF validation and body re-serialisation in proxy)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── Request ID middleware ─────────────────────────────────────────────────
app.use((req, _res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  next();
});

// ─── Routes ────────────────────────────────────────────────────────────────
app.use(routes);

// ─── 404 handler ───────────────────────────────────────────────────────────
app.use((req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// ─── Global error handler ──────────────────────────────────────────────────
app.use(errorHandler);

module.exports = app;
