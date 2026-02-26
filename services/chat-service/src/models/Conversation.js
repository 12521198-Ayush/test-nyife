'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Conversation = sequelize.define('Conversation', {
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
    contactId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'contact_id',
    },
    whatsappAccountId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'whatsapp_account_id',
    },
    contactPhone: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'contact_phone',
    },
    contactName: {
      type: DataTypes.STRING(255),
      allowNull: false,
      field: 'contact_name',
    },
    lastMessageContent: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'last_message_content',
    },
    lastMessageAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_message_at',
    },
    lastMessageDirection: {
      type: DataTypes.STRING(10),
      allowNull: true,
      field: 'last_message_direction',
    },
    unreadCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: 'unread_count',
    },
    status: {
      type: DataTypes.ENUM('open', 'resolved', 'closed'),
      allowNull: false,
      defaultValue: 'open',
    },
    assignedUserId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'assigned_user_id',
    },
    resolvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'resolved_at',
    },
    resolvedBy: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'resolved_by',
    },
  }, {
    tableName: 'conversations',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'conversations_organization_id' },
      { fields: ['contact_id'], name: 'conversations_contact_id' },
      { fields: ['assigned_user_id'], name: 'conversations_assigned_user_id' },
      { fields: ['status'], name: 'conversations_status' },
      { fields: ['last_message_at'], name: 'conversations_last_message_at' },
      {
        unique: true,
        fields: ['organization_id', 'contact_id', 'whatsapp_account_id'],
        name: 'conversations_org_contact_waba_unique',
      },
    ],
  });

  Conversation.associate = (models) => {
    Conversation.hasMany(models.ConversationTag, {
      foreignKey: 'conversation_id',
      as: 'tags',
      onDelete: 'CASCADE',
    });
    Conversation.hasMany(models.InternalNote, {
      foreignKey: 'conversation_id',
      as: 'notes',
      onDelete: 'CASCADE',
    });
  };

  return Conversation;
};
