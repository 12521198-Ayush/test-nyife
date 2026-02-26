'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const OutgoingWebhook = sequelize.define('OutgoingWebhook', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    organizationId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'organization_id',
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    url: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    method: {
      type: DataTypes.ENUM('GET', 'POST', 'PUT', 'PATCH'),
      allowNull: false,
      defaultValue: 'POST',
    },
    headers: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: {},
    },
    events: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
      comment: '["message.received","contact.created","campaign.completed"]',
    },
    secretKey: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'secret_key',
      comment: 'For HMAC signature verification',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
    successCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'success_count',
    },
    failureCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'failure_count',
    },
    lastCalledAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_called_at',
    },
  }, {
    tableName: 'outgoing_webhooks',
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['organization_id', 'is_active'] },
    ],
  });

  OutgoingWebhook.associate = (models) => {
    OutgoingWebhook.hasMany(models.WebhookCall, {
      foreignKey: 'webhook_id',
      as: 'calls',
    });
  };

  return OutgoingWebhook;
};
