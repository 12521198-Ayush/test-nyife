'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('automation_rules', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      whatsapp_account_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      name: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      type: {
        type: Sequelize.ENUM('keyword_reply', 'welcome_message', 'away_message', 'fallback'),
        allowNull: false,
      },
      trigger_config: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      response_config: {
        type: Sequelize.JSON,
        allowNull: false,
      },
      is_active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      priority: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      schedule: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      hit_count: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      last_triggered_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('automation_rules', ['organization_id', 'type', 'is_active']);
    await queryInterface.addIndex('automation_rules', ['organization_id']);
    await queryInterface.addIndex('automation_rules', ['whatsapp_account_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('automation_rules');
  },
};
