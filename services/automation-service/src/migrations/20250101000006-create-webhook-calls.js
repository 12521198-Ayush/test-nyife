'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('webhook_calls', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      webhook_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'outgoing_webhooks',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      event: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      request_body: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      response_status: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      response_body: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      success: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      error_message: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      duration: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('webhook_calls', ['webhook_id']);
    await queryInterface.addIndex('webhook_calls', ['event']);
    await queryInterface.addIndex('webhook_calls', ['created_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('webhook_calls');
  },
};
