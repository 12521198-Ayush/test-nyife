'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const EmailLog = sequelize.define('EmailLog', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    emailQueueId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'email_queue_id',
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
    status: {
      type: DataTypes.ENUM('sent', 'failed', 'bounced'),
      allowNull: false,
    },
    provider: {
      type: DataTypes.STRING(50),
      allowNull: false,
      defaultValue: 'smtp',
    },
    messageId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'message_id',
      comment: 'Message ID from SMTP provider',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  }, {
    tableName: 'email_logs',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['email_queue_id'] },
      { fields: ['to'] },
      { fields: ['status'] },
      { fields: ['created_at'] },
    ],
  });

  EmailLog.associate = (models) => {
    EmailLog.belongsTo(models.EmailQueue, {
      foreignKey: 'email_queue_id',
      as: 'emailQueue',
    });
  };

  return EmailLog;
};
