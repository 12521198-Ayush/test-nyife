'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const EmailQueue = sequelize.define('EmailQueue', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    to: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    subject: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    templateName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'template_name',
    },
    templateData: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {},
      field: 'template_data',
    },
    status: {
      type: DataTypes.ENUM('queued', 'processing', 'sent', 'failed'),
      allowNull: false,
      defaultValue: 'queued',
    },
    attempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    maxAttempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 3,
      field: 'max_attempts',
    },
    lastAttemptAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_attempt_at',
    },
    sentAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'sent_at',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    scheduledAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'scheduled_at',
    },
  }, {
    tableName: 'email_queues',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['status'] },
      { fields: ['scheduled_at'] },
      { fields: ['status', 'scheduled_at', 'attempts'] },
    ],
  });

  EmailQueue.associate = (models) => {
    EmailQueue.hasMany(models.EmailLog, {
      foreignKey: 'email_queue_id',
      as: 'logs',
    });
  };

  return EmailQueue;
};
