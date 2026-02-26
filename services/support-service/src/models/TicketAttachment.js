'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TicketAttachment = sequelize.define('TicketAttachment', {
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
    messageId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'message_id',
      references: {
        model: 'ticket_messages',
        key: 'id',
      },
    },
    fileName: {
      type: DataTypes.STRING(500),
      allowNull: false,
      field: 'file_name',
    },
    fileUrl: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'file_url',
    },
    fileType: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'file_type',
    },
    fileSize: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'file_size',
    },
    uploadedBy: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'uploaded_by',
    },
  }, {
    tableName: 'ticket_attachments',
    timestamps: true,
    updatedAt: false,
    underscored: true,
    indexes: [
      { fields: ['ticket_id'] },
      { fields: ['message_id'] },
    ],
  });

  TicketAttachment.associate = (models) => {
    TicketAttachment.belongsTo(models.Ticket, {
      foreignKey: 'ticketId',
      as: 'ticket',
      onDelete: 'CASCADE',
    });
    TicketAttachment.belongsTo(models.TicketMessage, {
      foreignKey: 'messageId',
      as: 'message',
      onDelete: 'SET NULL',
    });
  };

  return TicketAttachment;
};
