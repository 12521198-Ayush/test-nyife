'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WebhookLog = sequelize.define('WebhookLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    wabaId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'waba_id',
    },
    eventType: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'event_type',
    },
    payload: {
      type: DataTypes.JSON,
      allowNull: true,
    },
    processedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'processed_at',
    },
    error: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'webhook_logs',
    timestamps: true,
    underscored: true,
    updatedAt: false,
    indexes: [
      { fields: ['waba_id'], name: 'webhook_logs_waba_id' },
      { fields: ['event_type'], name: 'webhook_logs_event_type' },
      { fields: ['created_at'], name: 'webhook_logs_created_at' },
    ],
  });

  return WebhookLog;
};
