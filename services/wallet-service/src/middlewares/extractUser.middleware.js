'use strict';

const jwt = require('jsonwebtoken');
const { UnauthorizedError, createLogger } = require('../../../../shared');

const logger = createLogger('wallet-service:extract-user');

async function extractUser(req, _res, next) {
  try {
    let token = null;

    if (req.cookies && req.cookies.access_token) {
      token = req.cookies.access_token;
    }

    if (!token && req.headers.authorization) {
      const parts = req.headers.authorization.split(' ');
      if (parts.length === 2 && parts[0] === 'Bearer') {
        token = parts[1];
      }
    }

    if (!token) {
      throw new UnauthorizedError('Authentication required');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      isSuperAdmin: decoded.isSuperAdmin,
    };

    return next();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return next(err);
    }
    if (err.name === 'TokenExpiredError') {
      return next(new UnauthorizedError('Access token expired'));
    }
    if (err.name === 'JsonWebTokenError') {
      return next(new UnauthorizedError('Invalid access token'));
    }
    logger.error('Extract user middleware error', { error: err.message });
    return next(new UnauthorizedError('Authentication failed'));
  }
}

module.exports = { extractUser };
