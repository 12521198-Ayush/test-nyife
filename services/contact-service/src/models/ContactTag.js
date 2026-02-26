'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ContactTag = sequelize.define('ContactTag', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false,
    },
    contactId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'contact_id',
      references: {
        model: 'contacts',
        key: 'id',
      },
    },
    tagId: {
      type: DataTypes.UUID,
      allowNull: false,
      field: 'tag_id',
      references: {
        model: 'tags',
        key: 'id',
      },
    },
  }, {
    tableName: 'contact_tags',
    timestamps: true,
    underscored: true,
    updatedAt: false,
    indexes: [
      {
        unique: true,
        fields: ['contact_id', 'tag_id'],
        name: 'contact_tags_contact_tag_unique',
      },
    ],
  });

  return ContactTag;
};
