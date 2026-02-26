'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TranslationValue = sequelize.define('TranslationValue', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    translationKeyId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'translation_key_id',
      references: { model: 'translation_keys', key: 'id' },
    },
    locale: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'e.g. en, hi, ar, es',
    },
    value: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    isVerified: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
      field: 'is_verified',
    },
  }, {
    tableName: 'translation_values',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['translation_key_id', 'locale'] },
    ],
  });

  TranslationValue.associate = (models) => {
    TranslationValue.belongsTo(models.TranslationKey, {
      foreignKey: 'translationKeyId',
      as: 'translationKey',
    });
  };

  return TranslationValue;
};
