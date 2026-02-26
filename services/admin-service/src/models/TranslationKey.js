'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TranslationKey = sequelize.define('TranslationKey', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    key: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      comment: 'Dot notation e.g. common.save, auth.login.title',
    },
    namespace: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: 'common',
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  }, {
    tableName: 'translation_keys',
    timestamps: true,
    underscored: true,
  });

  TranslationKey.associate = (models) => {
    TranslationKey.hasMany(models.TranslationValue, {
      foreignKey: 'translationKeyId',
      as: 'values',
    });
  };

  return TranslationKey;
};
