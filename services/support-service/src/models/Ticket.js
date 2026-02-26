'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Ticket = sequelize.define('Ticket', {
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
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'user_id',
    },
    ticketNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      unique: true,
      field: 'ticket_number',
    },
    subject: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    category: {
      type: DataTypes.ENUM('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other'),
      allowNull: false,
      defaultValue: 'other',
    },
    priority: {
      type: DataTypes.ENUM('low', 'normal', 'high', 'urgent'),
      allowNull: false,
      defaultValue: 'normal',
    },
    status: {
      type: DataTypes.ENUM('open', 'in_progress', 'waiting_on_customer', 'waiting_on_support', 'resolved', 'closed'),
      allowNull: false,
      defaultValue: 'open',
    },
    assignedAdminId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'assigned_admin_id',
    },
    resolvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'resolved_at',
    },
    closedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'closed_at',
    },
    lastReplyAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_reply_at',
    },
    lastReplyBy: {
      type: DataTypes.ENUM('user', 'admin'),
      allowNull: true,
      field: 'last_reply_by',
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 5,
      },
    },
    ratingComment: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'rating_comment',
    },
  }, {
    tableName: 'tickets',
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'] },
      { fields: ['user_id'] },
      { fields: ['status'] },
      { fields: ['priority'] },
      { fields: ['ticket_number'], unique: true },
      { fields: ['assigned_admin_id'] },
    ],
  });

  Ticket.associate = (models) => {
    Ticket.hasMany(models.TicketMessage, {
      foreignKey: 'ticketId',
      as: 'messages',
      onDelete: 'CASCADE',
    });
    Ticket.hasMany(models.TicketAttachment, {
      foreignKey: 'ticketId',
      as: 'attachments',
      onDelete: 'CASCADE',
    });
  };

  return Ticket;
};
