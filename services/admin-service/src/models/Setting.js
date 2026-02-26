'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Setting = sequelize.define('Setting', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'general, auth, payment, smtp, tax, whatsapp, frontend, seo',
    },
    key: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    value: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Stored as JSON string',
    },
    type: {
      type: DataTypes.ENUM('string', 'number', 'boolean', 'json', 'encrypted'),
      allowNull: false,
      defaultValue: 'string',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_public',
      comment: 'Exposed to frontend without auth',
    },
  }, {
    tableName: 'settings',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['category', 'key'] },
      { fields: ['is_public'] },
    ],
  });

  return Setting;
};
