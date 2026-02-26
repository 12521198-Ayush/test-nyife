'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const EmailTemplate = sequelize.define('EmailTemplate', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'e.g. welcome, password_reset, payment_receipt, subscription_activated',
    },
    subject: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    htmlContent: {
      type: DataTypes.TEXT('long'),
      allowNull: false,
      field: 'html_content',
      comment: 'Handlebars template',
    },
    textContent: {
      type: DataTypes.TEXT('long'),
      allowNull: true,
      field: 'text_content',
    },
    variables: {
      type: DataTypes.JSON,
      allowNull: false,
      defaultValue: [],
      comment: 'List of available variables like [userName, appName]',
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'is_active',
    },
  }, {
    tableName: 'email_templates',
    timestamps: true,
    underscored: true,
  });

  return EmailTemplate;
};
