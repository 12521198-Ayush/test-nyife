'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MessageStatusHistory = sequelize.define('MessageStatusHistory', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    messageId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'message_id',
      references: {
        model: 'messages',
        key: 'id',
      },
    },
    status: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true,
    },
  }, {
    tableName: 'message_status_histories',
    timestamps: true,
    underscored: true,
    updatedAt: false, // Only createdAt, no updates
    indexes: [
      { fields: ['message_id'], name: 'msg_status_history_message_id' },
      { fields: ['status'], name: 'msg_status_history_status' },
    ],
  });

  MessageStatusHistory.associate = (models) => {
    MessageStatusHistory.belongsTo(models.Message, {
      foreignKey: 'message_id',
      as: 'message',
    });
  };

  return MessageStatusHistory;
};
