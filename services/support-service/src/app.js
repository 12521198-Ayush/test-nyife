'use strict';

require('dotenv').config();

const express = require('express');
const http = require('http');
const path = require('path');
const fs = require('fs');
const { Server: SocketIOServer } = require('socket.io');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { v4: uuidv4 } = require('uuid');
const { createLogger, NotFoundError } = require('../../../shared');
const { errorHandler } = require('./middlewares/errorHandler');
const routes = require('./routes');
const { initSocketIO } = require('./socket');

const logger = createLogger('support-service');

// Ensure uploads directory exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ─── Express app ───────────────────────────────────────────────────────────
const app = express();

// Create HTTP server for both Express and Socket.IO
const server = http.createServer(app);

// ─── Socket.IO ─────────────────────────────────────────────────────────────
const io = new SocketIOServer(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// Make io accessible to routes via app
app.set('io', io);

// Initialise Socket.IO handlers
initSocketIO(io);

// Security headers
app.set('trust proxy', 1);
app.use(helmet());

// CORS
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type', 'Authorization', 'X-Request-ID',
    'X-User-ID', 'X-User-Email', 'X-Organization-ID',
    'X-User-Is-Super-Admin',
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

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files for uploaded attachments
app.use('/uploads', express.static(path.resolve(uploadDir)));

// Request ID middleware
app.use((req, _res, next) => {
  req.id = req.headers['x-request-id'] || uuidv4();
  next();
});

// Health check
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'support-service' });
});

// ─── Routes ────────────────────────────────────────────────────────────────
app.use('/api/v1', routes);

// 404 handler
app.use((req, _res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// Global error handler
app.use(errorHandler);

module.exports = { app, server, io };
