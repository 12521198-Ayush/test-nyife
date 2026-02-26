'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AutomationRule = sequelize.define('AutomationRule', {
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
    whatsappAccountId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'whatsapp_account_id',
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM('keyword_reply', 'welcome_message', 'away_message', 'fallback'),
      allowNull: false,
    },
    triggerConfig: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: { keywords: [], matchType: 'contains', caseSensitive: false },
      field: 'trigger_config',
      comment: '{ keywords:[], matchType:"exact"|"contains"|"regex", caseSensitive:false }',
    },
    responseConfig: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: { type: 'text', content: '', templateId: null, templateParams: [], delay: 0 },
      field: 'response_config',
      comment: '{ type:"text"|"template"|"interactive", content, templateId, templateParams, delay }',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
    priority: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    schedule: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: '{ timezone:"UTC", days:[0-6], startTime:"09:00", endTime:"18:00" }',
    },
    hitCount: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0,
      field: 'hit_count',
    },
    lastTriggeredAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_triggered_at',
    },
  }, {
    tableName: 'automation_rules',
    timestamps: true,
    paranoid: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id', 'type', 'is_active'] },
      { fields: ['organization_id'] },
      { fields: ['whatsapp_account_id'] },
    ],
  });

  AutomationRule.associate = (models) => {
    // No direct associations to other local models
  };

  return AutomationRule;
};
