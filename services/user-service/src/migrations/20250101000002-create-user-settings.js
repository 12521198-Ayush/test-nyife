'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('user_settings', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
        unique: true,
      },
      notification_preferences: {
        type: Sequelize.JSON,
        allowNull: false,
        defaultValue: JSON.stringify({
          emailNotifications: true,
          pushNotifications: true,
          campaignAlerts: true,
          billingAlerts: true,
          securityAlerts: true,
          marketingEmails: false,
          weeklyReport: true,
        }),
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('user_settings', ['user_id'], {
      unique: true,
      name: 'user_settings_user_id_unique',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('user_settings');
  },
};
