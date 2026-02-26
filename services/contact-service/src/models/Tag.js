'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Tag = sequelize.define('Tag', {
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
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    color: {
      type: DataTypes.STRING(10),
      allowNull: false,
      defaultValue: '#3B82F6',
    },
  }, {
    tableName: 'tags',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['organization_id'], name: 'tags_organization_id' },
      {
        unique: true,
        fields: ['organization_id', 'name'],
        name: 'tags_org_name_unique',
      },
    ],
  });

  Tag.associate = (models) => {
    Tag.belongsToMany(models.Contact, {
      through: models.ContactTag,
      foreignKey: 'tagId',
      otherKey: 'contactId',
      as: 'contacts',
    });
  };

  return Tag;
};
