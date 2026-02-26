'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TicketMessage = sequelize.define('TicketMessage', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    ticketId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'ticket_id',
      references: {
        model: 'tickets',
        key: 'id',
      },
    },
    senderId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'sender_id',
    },
    senderType: {
      type: DataTypes.ENUM('user', 'admin'),
      allowNull: false,
      field: 'sender_type',
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    attachments: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Array of {name, url, type, size}',
    },
    isInternal: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_internal',
      comment: 'Admin-only internal notes not visible to users',
    },
  }, {
    tableName: 'ticket_messages',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['ticket_id'] },
      { fields: ['sender_id'] },
      { fields: ['sender_type'] },
    ],
  });

  TicketMessage.associate = (models) => {
    TicketMessage.belongsTo(models.Ticket, {
      foreignKey: 'ticketId',
      as: 'ticket',
      onDelete: 'CASCADE',
    });
    TicketMessage.hasMany(models.TicketAttachment, {
      foreignKey: 'messageId',
      as: 'messageAttachments',
      onDelete: 'SET NULL',
    });
  };

  return TicketMessage;
};
