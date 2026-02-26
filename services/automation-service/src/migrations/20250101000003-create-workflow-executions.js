'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('workflow_executions', {
      id: {
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
        primaryKey: true,
        allowNull: false,
      },
      workflow_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: {
          model: 'workflows',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      organization_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      contact_id: {
        type: Sequelize.UUID,
        allowNull: false,
      },
      current_node_id: {
        type: Sequelize.STRING(255),
        allowNull: true,
      },
      status: {
        type: Sequelize.ENUM('running', 'completed', 'failed', 'paused', 'cancelled'),
        allowNull: false,
        defaultValue: 'running',
      },
      context: {
        type: Sequelize.JSON,
        allowNull: true,
      },
      started_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      completed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      error_message: {
        type: Sequelize.TEXT,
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
    });

    await queryInterface.addIndex('workflow_executions', ['workflow_id']);
    await queryInterface.addIndex('workflow_executions', ['status']);
    await queryInterface.addIndex('workflow_executions', ['organization_id']);
    await queryInterface.addIndex('workflow_executions', ['contact_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('workflow_executions');
  },
};
