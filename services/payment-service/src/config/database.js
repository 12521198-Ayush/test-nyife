'use strict';

require('dotenv').config();

const config = {
  username: process.env.DB_USER || 'nyife',
  password: process.env.DB_PASSWORD || 'nyife_secret',
  database: process.env.DB_NAME || 'nyife_payment',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  pool: {
    max: Number(process.env.DB_POOL_MAX) || 20,
    min: Number(process.env.DB_POOL_MIN) || 5,
    acquire: 60000,
    idle: 10000,
  },
  dialectOptions: {
    connectTimeout: 60000,
  },
  logging: process.env.NODE_ENV === 'production' ? false : console.log,
  define: {
    timestamps: true,
    underscored: false,
  },
};

module.exports = {
  development: config,
  test: { ...config, database: `${config.database}_test` },
  staging: { ...config, logging: false },
  production: { ...config, logging: false },
};
