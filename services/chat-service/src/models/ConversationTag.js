'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ConversationTag = sequelize.define('ConversationTag', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    conversationId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'conversation_id',
      references: {
        model: 'conversations',
        key: 'id',
      },
      onDelete: 'CASCADE',
    },
    tagName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'tag_name',
    },
    tagColor: {
      type: DataTypes.STRING(20),
      allowNull: false,
      defaultValue: '#3B82F6',
      field: 'tag_color',
    },
  }, {
    tableName: 'conversation_tags',
    timestamps: true,
    updatedAt: false,
    underscored: true,
  });

  ConversationTag.associate = (models) => {
    ConversationTag.belongsTo(models.Conversation, {
      foreignKey: 'conversation_id',
      as: 'conversation',
      onDelete: 'CASCADE',
    });
  };

  return ConversationTag;
};
