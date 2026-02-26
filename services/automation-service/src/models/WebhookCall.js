'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const WebhookCall = sequelize.define('WebhookCall', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    webhookId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'webhook_id',
    },
    event: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    requestBody: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'request_body',
    },
    responseStatus: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'response_status',
    },
    responseBody: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'response_body',
    },
    success: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    duration: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Duration in milliseconds',
    },
  }, {
    tableName: 'webhook_calls',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['webhook_id'] },
      { fields: ['event'] },
      { fields: ['created_at'] },
    ],
  });

  WebhookCall.associate = (models) => {
    WebhookCall.belongsTo(models.OutgoingWebhook, {
      foreignKey: 'webhook_id',
      as: 'webhook',
    });
  };

  return WebhookCall;
};
