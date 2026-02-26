'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Message = sequelize.define('Message', {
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
    conversationId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'conversation_id',
    },
    whatsappAccountId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'whatsapp_account_id',
    },
    waMessageId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      unique: true,
      field: 'wa_message_id',
    },
    direction: {
      type: DataTypes.ENUM('inbound', 'outbound'),
      allowNull: false,
    },
    messageType: {
      type: DataTypes.ENUM(
        'text', 'image', 'video', 'audio', 'document',
        'template', 'interactive', 'reaction', 'location',
        'contacts', 'sticker', 'flow',
      ),
      allowNull: false,
      field: 'message_type',
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    mediaUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'media_url',
    },
    mediaMimeType: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'media_mime_type',
    },
    mediaFilename: {
      type: DataTypes.STRING(512),
      allowNull: true,
      field: 'media_filename',
    },
    mediaSize: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'media_size',
    },
    templateName: {
      type: DataTypes.STRING(512),
      allowNull: true,
      field: 'template_name',
    },
    templateLanguage: {
      type: DataTypes.STRING(10),
      allowNull: true,
      field: 'template_language',
    },
    templateParams: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'template_params',
    },
    interactiveData: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'interactive_data',
    },
    flowResponse: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'flow_response',
    },
    status: {
      type: DataTypes.ENUM('pending', 'sent', 'delivered', 'read', 'failed', 'received'),
      allowNull: false,
      defaultValue: 'pending',
    },
    errorCode: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'error_code',
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'error_message',
    },
    replyToMessageId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'reply_to_message_id',
    },
    replyToWaMessageId: {
      type: DataTypes.STRING(255),
      allowNull: true,
      field: 'reply_to_wa_message_id',
    },
    sentBy: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'sent_by',
    },
    campaignId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'campaign_id',
    },
    costAmount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      field: 'cost_amount',
      comment: 'Cost in paise',
    },
  }, {
    tableName: 'messages',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'messages_organization_id' },
      { fields: ['contact_id'], name: 'messages_contact_id' },
      { fields: ['wa_message_id'], unique: true, name: 'messages_wa_message_id_unique' },
      { fields: ['conversation_id'], name: 'messages_conversation_id' },
      { fields: ['campaign_id'], name: 'messages_campaign_id' },
      { fields: ['status'], name: 'messages_status' },
      { fields: ['direction'], name: 'messages_direction' },
      { fields: ['created_at'], name: 'messages_created_at' },
    ],
  });

  Message.associate = (models) => {
    Message.hasMany(models.MessageStatusHistory, {
      foreignKey: 'message_id',
      as: 'statusHistory',
    });

    // Self-referencing for reply threads
    Message.belongsTo(models.Message, {
      foreignKey: 'reply_to_message_id',
      as: 'replyTo',
    });
  };

  return Message;
};
