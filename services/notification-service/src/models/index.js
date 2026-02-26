'use strict';

const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const { createLogger } = require('../../../../shared');

const logger = createLogger('notification-service:db');
const env = process.env.NODE_ENV || 'development';
const config = require('../config/database')[env];
const basename = path.basename(__filename);

const sequelize = new Sequelize(config.database, config.username, config.password, {
  host: config.host,
  port: config.port,
  dialect: config.dialect,
  pool: config.pool,
  dialectOptions: config.dialectOptions,
  logging: config.logging ? (msg) => logger.debug(msg) : false,
  define: config.define,
});

const db = {};

// Auto-load all model files in this directory
fs.readdirSync(__dirname)
  .filter((file) => (
    file.indexOf('.') !== 0 &&
    file !== basename &&
    file.slice(-3) === '.js' &&
    !file.includes('.test.')
  ))
  .forEach((file) => {
    const model = require(path.join(__dirname, file))(sequelize);
    db[model.name] = model;
  });

// Run associations
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;
