'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('tickets', {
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
      ticket_number: {
        type: Sequelize.STRING(20),
        allowNull: false,
        unique: true,
      },
      subject: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      category: {
        type: Sequelize.ENUM('billing', 'technical', 'account', 'feature_request', 'bug_report', 'other'),
        allowNull: false,
        defaultValue: 'other',
      },
      priority: {
        type: Sequelize.ENUM('low', 'normal', 'high', 'urgent'),
        allowNull: false,
        defaultValue: 'normal',
      },
      status: {
        type: Sequelize.ENUM('open', 'in_progress', 'waiting_on_customer', 'waiting_on_support', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
      },
      assigned_admin_id: {
        type: Sequelize.UUID,
        allowNull: true,
      },
      resolved_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      closed_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_reply_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_reply_by: {
        type: Sequelize.ENUM('user', 'admin'),
        allowNull: true,
      },
      rating: {
        type: Sequelize.INTEGER,
        allowNull: true,
      },
      rating_comment: {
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
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
      deleted_at: {
        type: Sequelize.DATE,
        allowNull: true,
      },
    });

    await queryInterface.addIndex('tickets', ['organization_id']);
    await queryInterface.addIndex('tickets', ['user_id']);
    await queryInterface.addIndex('tickets', ['status']);
    await queryInterface.addIndex('tickets', ['priority']);
    await queryInterface.addIndex('tickets', ['ticket_number'], { unique: true });
    await queryInterface.addIndex('tickets', ['assigned_admin_id']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('tickets');
  },
};
