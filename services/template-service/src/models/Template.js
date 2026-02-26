'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Template = sequelize.define('Template', {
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
    whatsappAccountId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'whatsapp_account_id',
    },
    metaTemplateId: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'meta_template_id',
    },
    name: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    language: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: 'en_US',
    },
    category: {
      type: DataTypes.ENUM('MARKETING', 'UTILITY', 'AUTHENTICATION'),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM('draft', 'pending', 'approved', 'rejected', 'paused', 'disabled'),
      allowNull: false,
      defaultValue: 'draft',
    },
    components: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Full Meta template components array',
    },
    headerType: {
      type: DataTypes.STRING(20),
      allowNull: true,
      field: 'header_type',
      comment: 'TEXT, IMAGE, VIDEO, DOCUMENT',
    },
    headerContent: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'header_content',
    },
    bodyText: {
      type: DataTypes.TEXT,
      allowNull: false,
      field: 'body_text',
    },
    footerText: {
      type: DataTypes.STRING(60),
      allowNull: true,
      field: 'footer_text',
    },
    buttons: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Array of button objects',
    },
    sampleValues: {
      type: DataTypes.JSON,
      allowNull: true,
      field: 'sample_values',
    },
    rejectionReason: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'rejection_reason',
    },
    qualityScore: {
      type: DataTypes.STRING(50),
      allowNull: true,
      field: 'quality_score',
    },
  }, {
    tableName: 'templates',
    timestamps: true,
    underscored: true,
    paranoid: true,
    indexes: [
      { fields: ['organization_id'], name: 'templates_organization_id' },
      { fields: ['whatsapp_account_id'], name: 'templates_whatsapp_account_id' },
      { fields: ['name', 'language'], name: 'templates_name_language' },
      { fields: ['status'], name: 'templates_status' },
      { fields: ['meta_template_id'], name: 'templates_meta_template_id' },
    ],
  });

  Template.associate = (models) => {
    Template.hasMany(models.TemplateUsage, {
      foreignKey: 'template_id',
      as: 'usages',
    });
  };

  return Template;
};
