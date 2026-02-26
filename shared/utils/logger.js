const winston = require('winston');

function createLogger(serviceName) {
  return winston.createLogger({
    level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      process.env.NODE_ENV === 'production'
        ? winston.format.json()
        : winston.format.combine(winston.format.colorize(), winston.format.printf(({ timestamp, level, message, ...meta }) => {
            const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
            return `${timestamp} [${serviceName}] ${level}: ${message}${metaStr}`;
          })),
    ),
    defaultMeta: { service: serviceName },
    transports: [new winston.transports.Console()],
  });
}

module.exports = { createLogger };
