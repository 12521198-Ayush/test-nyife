'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Contact = sequelize.define('Contact', {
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
    firstName: {
      type: DataTypes.STRING(100),
      allowNull: false,
      field: 'first_name',
    },
    lastName: {
      type: DataTypes.STRING(100),
      allowNull: true,
      field: 'last_name',
    },
    phoneNumber: {
      type: DataTypes.STRING(20),
      allowNull: false,
      field: 'phone_number',
    },
    email: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    customFields: {
      type: DataTypes.JSON,
      allowNull: true,
      defaultValue: {},
      field: 'custom_fields',
    },
    assignedUserId: {
      type: DataTypes.UUID,
      allowNull: true,
      field: 'assigned_user_id',
    },
    lastContactedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_contacted_at',
    },
    lastInboundAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: 'last_inbound_at',
    },
  }, {
    tableName: 'contacts',
    timestamps: true,
    underscored: true,
    paranoid: true,
    indexes: [
      { fields: ['organization_id'], name: 'contacts_organization_id' },
      { fields: ['phone_number'], name: 'contacts_phone_number' },
      { fields: ['email'], name: 'contacts_email' },
      { fields: ['assigned_user_id'], name: 'contacts_assigned_user_id' },
      {
        unique: true,
        fields: ['organization_id', 'phone_number'],
        name: 'contacts_org_phone_unique',
      },
    ],
  });

  Contact.associate = (models) => {
    Contact.belongsToMany(models.Tag, {
      through: models.ContactTag,
      foreignKey: 'contactId',
      otherKey: 'tagId',
      as: 'tags',
    });
    Contact.belongsToMany(models.Group, {
      through: models.GroupMember,
      foreignKey: 'contactId',
      otherKey: 'groupId',
      as: 'groups',
    });
  };

  return Contact;
};
