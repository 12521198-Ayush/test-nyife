'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('agent_metrics', {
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
      user_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      conversations_handled: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      messages_handled: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      avg_response_time_sec: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      first_response_time_sec: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      resolved_count: {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 0,
      },
      rating: {
        type: Sequelize.DECIMAL(3, 2),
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
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('agent_metrics', ['organization_id']);
    await queryInterface.addIndex('agent_metrics', ['user_id']);
    await queryInterface.addIndex('agent_metrics', ['date']);
    await queryInterface.addIndex('agent_metrics', ['organization_id', 'user_id', 'date'], {
      unique: true,
      name: 'agent_metrics_unique_combo',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('agent_metrics');
  },
};
