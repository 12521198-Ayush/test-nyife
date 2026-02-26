'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('webhook_logs', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      waba_id: {
        type: Sequelize.STRING(100),
        allowNull: true,
      },
      event_type: {
        type: Sequelize.STRING(100),
        allowNull: false,
      },
      payload: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      processed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      error: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('webhook_logs', ['waba_id'], {
      name: 'webhook_logs_waba_id',
    });
    await queryInterface.addIndex('webhook_logs', ['event_type'], {
      name: 'webhook_logs_event_type',
    });
    await queryInterface.addIndex('webhook_logs', ['created_at'], {
      name: 'webhook_logs_created_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('webhook_logs');
  },
};
